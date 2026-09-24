package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

func AddWorkoutLog(ctx context.Context, entry global.WorkoutLog) error {
	query := `
		INSERT INTO fitness_app.workout_logs (user_id, workout_day_id, completed_date, duration_minutes, note)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.ExecContext(ctx, query, entry.UserID, entry.WorkoutDayID, entry.CompletedDate, entry.DurationMinutes, entry.Note)
	return err
}

func GetWorkoutLog(ctx context.Context, id int) (global.WorkoutLog, error) {
	query := `
		SELECT id, user_id, workout_day_id, completed_date, COALESCE(duration_minutes, 0), COALESCE(note, ''), created_at, updated_at
		FROM fitness_app.workout_logs
		WHERE id = ? AND is_deleted = 0
	`
	var entry global.WorkoutLog
	err := database.MySQL.QueryRowContext(ctx, query, id).Scan(&entry.ID, &entry.UserID, &entry.WorkoutDayID, &entry.CompletedDate, &entry.DurationMinutes, &entry.Note, &entry.TimeStamp, &entry.Updated)
	return entry, err
}

func GetWorkoutLogs(ctx context.Context, userId, workoutDayID, before, limit int) ([]global.WorkoutLog, error) {
	query := `
		SELECT id, user_id, workout_day_id, completed_date, COALESCE(duration_minutes, 0), COALESCE(note, ''), created_at, updated_at
		FROM fitness_app.workout_logs
		WHERE user_id = ? AND is_deleted = 0
	`
	args := []any{userId}
	if workoutDayID != 0 {
		query += " AND workout_day_id = ?"
		args = append(args, workoutDayID)
	}
	if before != 0 {
		query += " AND id < ?"
		args = append(args, before)
	}
	query += " ORDER BY id DESC LIMIT ?"
	args = append(args, limit)
	rows, err := database.MySQL.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	entries := make([]global.WorkoutLog, 0)
	for rows.Next() {
		var entry global.WorkoutLog
		if err := rows.Scan(&entry.ID, &entry.UserID, &entry.WorkoutDayID, &entry.CompletedDate, &entry.DurationMinutes, &entry.Note, &entry.TimeStamp, &entry.Updated); err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, rows.Err()
}
