package database

import (
	"context"
	"database/sql"
	"fmt"
	"time"
)

// Non-destructive, idempotent upgrades for existing installations.
// Duplicate usernames require an explicit operator decision; never silently rename users.
func migrate(db *sql.DB) error {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	conn, err := db.Conn(ctx)
	if err != nil {
		return err
	}
	defer conn.Close()
	var locked int
	if err := conn.QueryRowContext(ctx, "SELECT GET_LOCK('trainiq_schema_migration', 30)").Scan(&locked); err != nil {
		return err
	}
	if locked != 1 {
		return fmt.Errorf("could not acquire schema migration lock")
	}
	defer conn.ExecContext(context.Background(), "SELECT RELEASE_LOCK('trainiq_schema_migration')")
	var usernameIndex int
	if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='users' AND index_name='uq_users_username'").Scan(&usernameIndex); err != nil {
		return err
	}
	if usernameIndex == 0 {
		var duplicates int
		if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM (SELECT LOWER(TRIM(username)) FROM users GROUP BY LOWER(TRIM(username)) HAVING COUNT(*) > 1) d").Scan(&duplicates); err != nil {
			return err
		}
		if duplicates > 0 {
			return fmt.Errorf("%d duplicate username groups: resolve duplicate usernames in users before restarting; no accounts have been changed", duplicates)
		}
		if _, err := conn.ExecContext(ctx, "UPDATE users SET username=LOWER(TRIM(username)) WHERE BINARY username <> BINARY LOWER(TRIM(username))"); err != nil {
			return err
		}
	}
	// Older installations may predate the exercise_type column.
	var exerciseTypeColumn int
	if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='exercises' AND column_name='exercise_type'").Scan(&exerciseTypeColumn); err != nil {
		return err
	}
	if exerciseTypeColumn == 0 {
		if _, err := conn.ExecContext(ctx, "ALTER TABLE exercises ADD COLUMN exercise_type VARCHAR(20) NOT NULL DEFAULT 'gym' AFTER difficulty"); err != nil {
			return err
		}
	}
	var durationColumn int
	if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='exercise_logs' AND column_name='duration_minutes'").Scan(&durationColumn); err != nil {
		return err
	}
	if durationColumn == 0 {
		if _, err := conn.ExecContext(ctx, "ALTER TABLE exercise_logs ADD COLUMN duration_minutes INT NOT NULL DEFAULT 0 AFTER weight_kg"); err != nil {
			return err
		}
	}
	var tokenType string
	if err := conn.QueryRowContext(ctx, "SELECT COLUMN_TYPE FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='sessions' AND column_name='token'").Scan(&tokenType); err != nil {
		return err
	}
	if tokenType != "varbinary(64)" {
		if _, err := conn.ExecContext(ctx, "ALTER TABLE sessions MODIFY token VARBINARY(64) NOT NULL"); err != nil {
			return err
		}
	}
	indexes := []struct{ table, name, definition string }{
		{"exercises", "idx_exercise_name", "INDEX idx_exercise_name (name)"},
		{"exercise_logs", "idx_exercise_set", "INDEX idx_exercise_set (workout_log_id,exercise_id,set_number,is_deleted)"},
		{"weight_logs", "idx_weight_date", "INDEX idx_weight_date (user_id,is_deleted,log_date,id)"},
		{"workout_logs", "idx_workout_date", "INDEX idx_workout_date (user_id,is_deleted,completed_date,id)"},
		{"users", "uq_users_username", "UNIQUE INDEX uq_users_username (username)"},
		{"sessions", "uq_session_user", "UNIQUE INDEX uq_session_user (user_id)"},
		{"sessions", "uq_session_token", "UNIQUE INDEX uq_session_token (token)"},
		{"exercises", "idx_exercise_group", "INDEX idx_exercise_group (muscle_group,is_deleted,id)"},
		{"exercises", "idx_exercise_generation", "INDEX idx_exercise_generation (muscle_group,exercise_type,is_deleted,id)"},
		{"workout_days", "idx_wd_user", "INDEX idx_wd_user (user_id,is_deleted,workout_plan_id,id)"},
		{"weight_logs", "idx_weight_page", "INDEX idx_weight_page (user_id,is_deleted,id)"},
		{"workout_logs", "idx_workout_page", "INDEX idx_workout_page (user_id,is_deleted,id)"},
		{"workout_logs", "idx_workout_day_page", "INDEX idx_workout_day_page (user_id,workout_day_id,is_deleted,id)"},
		{"exercise_logs", "idx_exercise_log_page", "INDEX idx_exercise_log_page (workout_log_id,is_deleted,id)"},
		{"chat_messages", "idx_chat_page", "INDEX idx_chat_page (user_id,is_deleted,id)"},
		{"chat_messages", "idx_chat_quota", "INDEX idx_chat_quota (user_id,sender,created_at)"},
	}
	for _, index := range indexes {
		var exists int
		if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND index_name=?", index.table, index.name).Scan(&exists); err != nil {
			return err
		}
		if exists != 0 {
			continue
		}
		if index.name == "uq_session_user" {
			// Keep the latest session only; older sessions are superseded by login semantics.
			if _, err := conn.ExecContext(ctx, "DELETE old FROM sessions old JOIN sessions newer ON old.user_id=newer.user_id AND old.id<newer.id"); err != nil {
				return err
			}
		}
		if _, err := conn.ExecContext(ctx, "ALTER TABLE "+index.table+" ADD "+index.definition); err != nil {
			return fmt.Errorf("%s: %w", index.name, err)
		}
	}
	// Validate legacy references before adding constraints. Never discard orphaned history.
	for _, fk := range []struct{ table, column, parent, name string }{
		{"exercise_logs", "exercise_id", "exercises", "fk_exercise_log_exercise"},
		{"workout_days", "user_id", "users", "fk_workout_day_user"},
	} {
		var exists int
		if err := conn.QueryRowContext(ctx, `SELECT COUNT(*) FROM information_schema.key_column_usage
            WHERE table_schema=DATABASE() AND table_name=? AND column_name=?
            AND referenced_table_name=? AND referenced_column_name='id'`, fk.table, fk.column, fk.parent).Scan(&exists); err != nil {
			return err
		}
		if exists != 0 {
			continue
		}
		var orphans int
		if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM "+fk.table+" child LEFT JOIN "+fk.parent+" parent ON parent.id=child."+fk.column+" WHERE parent.id IS NULL").Scan(&orphans); err != nil {
			return err
		}
		if orphans != 0 {
			return fmt.Errorf("%s.%s has %d orphaned references; repair these records before restarting; no history has been deleted", fk.table, fk.column, orphans)
		}
		if _, err := conn.ExecContext(ctx, "ALTER TABLE "+fk.table+" ADD CONSTRAINT "+fk.name+" FOREIGN KEY ("+fk.column+") REFERENCES "+fk.parent+" (id)"); err != nil {
			return err
		}
	}
	// A flag distinguishes legacy raw tokens from digests, including after an interrupted upgrade.
	var hashedColumn int
	if err := conn.QueryRowContext(ctx, "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='sessions' AND column_name='token_hashed'").Scan(&hashedColumn); err != nil {
		return err
	}
	if hashedColumn == 0 {
		if _, err := conn.ExecContext(ctx, "ALTER TABLE sessions ADD COLUMN token_hashed TINYINT NOT NULL DEFAULT 0"); err != nil {
			return err
		}
	}
	if _, err := conn.ExecContext(ctx, "UPDATE sessions SET token=SHA2(token,256), token_hashed=1, updated_at=updated_at WHERE token_hashed=0"); err != nil {
		return err
	}
	return nil
}
