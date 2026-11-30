package database

import (
	"fmt"
	"log"
	"strings"
)

var tables = map[string][]string{
	"users":                 {"id", "username", "email", "password_hash", "created_at", "updated_at", "sync_version", "is_deleted"},
	"user_profiles":         {"id", "user_id", "age", "gender", "height_cm", "weight_kg", "body_fat", "target_weight_kg", "goal", "activity_level", "training_days_per_week", "place", "created_at", "updated_at", "sync_version", "is_deleted"},
	"plans":                 {"id", "user_id", "daily_calories", "protein_g", "carbs_g", "fats_g", "plan_status", "created_at", "updated_at", "sync_version", "is_deleted"},
	"workout_plans":         {"id", "user_id", "type", "goal", "days_per_week", "created_at", "updated_at", "sync_version", "is_deleted"},
	"workout_days":          {"id", "user_id", "workout_plan_id", "day_name", "focus_area", "created_at", "updated_at", "sync_version", "is_deleted"},
	"exercises":             {"id", "name", "muscle_group", "equipment", "difficulty", "exercise_type", "instructions", "video_url", "created_at", "updated_at", "sync_version", "is_deleted"},
	"workout_day_exercises": {"id", "workout_day_id", "exercise_id", "sets_count", "reps_text", "rest_seconds", "exercise_order", "minutes", "sync_version", "is_deleted"},
	"weight_logs":           {"id", "user_id", "weight_kg", "log_date", "note", "created_at", "updated_at", "sync_version", "is_deleted"},
	"workout_logs":          {"id", "user_id", "workout_day_id", "completed_date", "duration_minutes", "note", "created_at", "updated_at", "sync_version", "is_deleted"},
	"exercise_logs":         {"id", "workout_log_id", "exercise_id", "set_number", "reps", "weight_kg", "duration_minutes", "created_at", "updated_at", "sync_version", "is_deleted"},
	"chat_messages":         {"id", "user_id", "sender", "message", "created_at", "sync_version", "is_deleted"},
	"sync_queue":            {"id", "table_name", "record_id", "operation", "created_at", "processed"},
}

func SyncTable(table string, columns []string) {
	isSQLite := SQLite.Driver() != nil

	cols := make([]string, len(columns))
	copy(cols, columns)

	for i, col := range cols {
		if isSQLite && col == "sync_version" {
			cols[i] = "sync_status"
		}
	}

	colStr := strings.Join(cols, ", ")

	selectColumns := append([]string(nil), columns...)
	for i, col := range selectColumns {
		if col == "password_hash" {
			selectColumns[i] = "'' AS password_hash"
		}
	}
	rows, err := MySQL.Query(fmt.Sprintf("SELECT %s FROM %s", strings.Join(selectColumns, ", "), table))
	if err != nil {
		log.Printf("Sync error for table %s: %v", table, err)
		return
	}
	defer rows.Close()

	tx, err := SQLite.Begin()
	if err != nil {
		log.Printf("SQLite transaction error for table %s: %v", table, err)
		return
	}

	defer tx.Rollback()
	if _, err := tx.Exec(fmt.Sprintf("DELETE FROM %s", table)); err != nil {
		log.Printf("SQLite delete error for %s: %v", table, err)
		return
	}

	placeholders := strings.Repeat("?,", len(cols))
	placeholders = placeholders[:len(placeholders)-1]
	stmt, err := tx.Prepare(fmt.Sprintf("INSERT INTO %s(%s) VALUES(%s)", table, colStr, placeholders))
	if err != nil {
		log.Printf("SQLite prepare error for table %s: %v", table, err)
		return
	}
	defer stmt.Close()

	// Insert rows
	vals := make([]any, len(columns))
	for rows.Next() {
		// prepare placeholders
		for i := range vals {
			var val any
			vals[i] = &val
		}

		// scan MySQL row
		if err := rows.Scan(vals...); err != nil {
			log.Printf("MySQL scan error for table %s: %v", table, err)
			return
		}

		// convert []byte -> string for SQLite (all text columns)
		for i := range vals {
			v := *(vals[i].(*any))
			if b, ok := v.([]byte); ok {
				*(vals[i].(*any)) = string(b)
			}
		}

		// insert into SQLite
		if _, err := stmt.Exec(vals...); err != nil {
			log.Printf("SQLite insert error for table %s: %v", table, err)
			return
		}
	}

	if err := rows.Err(); err != nil {
		log.Printf("MySQL rows error for %s: %v", table, err)
		return
	}
	if err := tx.Commit(); err != nil {
		log.Printf("SQLite commit error for table %s: %v", table, err)
		return
	}

	log.Printf("Synced table %s successfully", table)
}

func SyncAll() {
	if _, err := SQLite.Exec("PRAGMA secure_delete=ON"); err != nil {
		log.Fatal("Failed to enable snapshot redaction: ", err)
	}
	// Also sanitize snapshots made by earlier versions even if a later sync fails.
	if _, err := SQLite.Exec("DELETE FROM sessions"); err != nil {
		log.Fatal("Failed to remove snapshot sessions: ", err)
	}
	if _, err := SQLite.Exec("UPDATE users SET password_hash='' WHERE password_hash IS NOT NULL"); err != nil {
		log.Fatal("Failed to redact snapshot credentials: ", err)
	}
	if _, err := SQLite.Exec("VACUUM"); err != nil {
		log.Fatal("Failed to compact redacted snapshot: ", err)
	}
	for t, cols := range tables {
		SyncTable(t, cols)
	}
}
