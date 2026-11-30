package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
	"database/sql"
	"errors"
)

var ErrExerciseSetConflict = errors.New("exercise set already exists with different values")

func AddExerciseLog(ctx context.Context, entry global.ExerciseLog) error {
	tx, err := database.MySQL.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var parentID int
	if err = tx.QueryRowContext(ctx, "SELECT id FROM workout_logs WHERE id=? AND is_deleted=0 FOR UPDATE", entry.WorkoutLogID).Scan(&parentID); err != nil {
		return err
	}
	rows, err := tx.QueryContext(ctx, "SELECT COALESCE(reps,0), COALESCE(weight_kg,0), COALESCE(duration_minutes,0) FROM exercise_logs WHERE workout_log_id=? AND exercise_id=? AND set_number=? AND is_deleted=0", entry.WorkoutLogID, entry.ExerciseID, entry.SetNumber)
	if err != nil {
		return err
	}
	found, conflict := false, false
	for rows.Next() {
		var reps, minutes int
		var weight float64
		if err = rows.Scan(&reps, &weight, &minutes); err != nil {
			rows.Close()
			return err
		}
		found = true
		conflict = conflict || reps != entry.Reps || weight != entry.Weight || minutes != entry.DurationMinutes
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	if conflict {
		return ErrExerciseSetConflict
	}
	// Identical retries succeed without another insert; conflicting retries never overwrite history.
	if found {
		return tx.Commit()
	}
	_, err = tx.ExecContext(ctx, "INSERT INTO exercise_logs (workout_log_id,exercise_id,set_number,reps,weight_kg,duration_minutes) VALUES (?,?,?,?,?,?)", entry.WorkoutLogID, entry.ExerciseID, entry.SetNumber, entry.Reps, entry.Weight, entry.DurationMinutes)
	if err != nil {
		return err
	}
	return tx.Commit()
}

func GetExerciseLog(ctx context.Context, id int) (global.ExerciseLog, error) {
	query := `
		SELECT el.id, el.workout_log_id, el.exercise_id, COALESCE(el.set_number, 0), COALESCE(el.reps, 0), COALESCE(el.weight_kg, 0), COALESCE(el.duration_minutes, 0), el.created_at, el.updated_at
		FROM exercise_logs el
		JOIN workout_logs wl ON wl.id = el.workout_log_id
		WHERE el.id = ? AND el.is_deleted = 0 AND wl.is_deleted = 0
	`
	var entry global.ExerciseLog
	err := database.MySQL.QueryRowContext(ctx, query, id).Scan(&entry.ID, &entry.WorkoutLogID, &entry.ExerciseID, &entry.SetNumber, &entry.Reps, &entry.Weight, &entry.DurationMinutes, &entry.TimeStamp, &entry.Updated)
	return entry, err
}

func GetExerciseLogs(ctx context.Context, userId, workoutLogID, before, limit int) ([]global.ExerciseLog, error) {
	query := `
		SELECT el.id, el.workout_log_id, el.exercise_id, COALESCE(el.set_number, 0), COALESCE(el.reps, 0), COALESCE(el.weight_kg, 0), COALESCE(el.duration_minutes, 0), el.created_at, el.updated_at
		FROM exercise_logs el
		JOIN workout_logs wl ON wl.id = el.workout_log_id
		WHERE wl.user_id = ? AND el.is_deleted = 0 AND wl.is_deleted = 0
	`
	args := []any{userId}
	if workoutLogID != 0 {
		query += " AND el.workout_log_id = ?"
		args = append(args, workoutLogID)
	}
	if before != 0 {
		query += " AND el.id < ?"
		args = append(args, before)
	}
	query += " ORDER BY el.id DESC LIMIT ?"
	args = append(args, limit)
	rows, err := database.MySQL.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	entries := make([]global.ExerciseLog, 0)
	for rows.Next() {
		var entry global.ExerciseLog
		if err := rows.Scan(&entry.ID, &entry.WorkoutLogID, &entry.ExerciseID, &entry.SetNumber, &entry.Reps, &entry.Weight, &entry.DurationMinutes, &entry.TimeStamp, &entry.Updated); err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, rows.Err()
}
