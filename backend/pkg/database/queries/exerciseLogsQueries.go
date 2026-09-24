package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

func AddExerciseLog(ctx context.Context, entry global.ExerciseLog) error {
	query := `
		INSERT INTO fitness_app.exercise_logs (workout_log_id, exercise_id, set_number, reps, weight_kg)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.ExecContext(ctx, query, entry.WorkoutLogID, entry.ExerciseID, entry.SetNumber, entry.Reps, entry.Weight)
	return err
}

func GetExerciseLog(ctx context.Context, id int) (global.ExerciseLog, error) {
	query := `
		SELECT el.id, el.workout_log_id, el.exercise_id, COALESCE(el.set_number, 0), COALESCE(el.reps, 0), COALESCE(el.weight_kg, 0), el.created_at, el.updated_at
		FROM fitness_app.exercise_logs el
		JOIN fitness_app.workout_logs wl ON wl.id = el.workout_log_id
		WHERE el.id = ? AND el.is_deleted = 0 AND wl.is_deleted = 0
	`
	var entry global.ExerciseLog
	err := database.MySQL.QueryRowContext(ctx, query, id).Scan(&entry.ID, &entry.WorkoutLogID, &entry.ExerciseID, &entry.SetNumber, &entry.Reps, &entry.Weight, &entry.TimeStamp, &entry.Updated)
	return entry, err
}

func GetExerciseLogs(ctx context.Context, userId, workoutLogID, before, limit int) ([]global.ExerciseLog, error) {
	query := `
		SELECT el.id, el.workout_log_id, el.exercise_id, COALESCE(el.set_number, 0), COALESCE(el.reps, 0), COALESCE(el.weight_kg, 0), el.created_at, el.updated_at
		FROM fitness_app.exercise_logs el
		JOIN fitness_app.workout_logs wl ON wl.id = el.workout_log_id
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
		if err := rows.Scan(&entry.ID, &entry.WorkoutLogID, &entry.ExerciseID, &entry.SetNumber, &entry.Reps, &entry.Weight, &entry.TimeStamp, &entry.Updated); err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, rows.Err()
}
