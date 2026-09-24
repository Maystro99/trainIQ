package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
	"database/sql"
)

// GetWorkoutDaySettings locks the plan until the schedule transaction completes.
func GetWorkoutDaySettings(ctx context.Context, tx *sql.Tx, workoutPlanID int) (string, int, error) {
	query := `
		SELECT type, days_per_week
		FROM workout_plans
		WHERE id = ? AND is_deleted = 0
		FOR UPDATE
	`
	var split string
	var trainingDays int
	err := tx.QueryRowContext(ctx, query, workoutPlanID).Scan(&split, &trainingDays)
	return split, trainingDays, err
}

// SaveWorkoutDay inserts a missing day or optionally updates an existing day.
// Call after GetWorkoutDaySettings in the same transaction to prevent duplicates.
func SaveWorkoutDay(ctx context.Context, tx *sql.Tx, workoutPlanID int, dayName, focus string, update bool) error {
	query := `
		SELECT id
		FROM workout_days
		WHERE workout_plan_id = ? AND day_name = ? AND is_deleted = 0
	`
	var dayID int
	err := tx.QueryRowContext(ctx, query, workoutPlanID, dayName).Scan(&dayID)
	switch {
	case err == sql.ErrNoRows:
		query = `
			INSERT INTO workout_days (user_id, workout_plan_id, day_name, focus_area)
			SELECT user_id, id, ?, ? FROM workout_plans WHERE id = ?
		`
		_, err = tx.ExecContext(ctx, query, dayName, focus, workoutPlanID)
	case err != nil:
		return err
	case update:
		query = `
			UPDATE workout_days
			SET focus_area = ?, sync_version = sync_version + 1
			WHERE id = ?
		`
		_, err = tx.ExecContext(ctx, query, focus, dayID)
	}
	return err
}

func GetWorkoutDays(ctx context.Context, userId int) ([]global.WorkoutDay, error) {
	query := `
		SELECT id, user_id, workout_plan_id, day_name, COALESCE(focus_area, ''), created_at, updated_at
		FROM workout_days
		WHERE user_id = ? AND is_deleted = 0
        AND EXISTS (SELECT 1 FROM workout_plans p WHERE p.id=workout_days.workout_plan_id AND p.user_id=workout_days.user_id AND p.is_deleted=0)
		ORDER BY workout_plan_id, FIELD(day_name, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'), id
	`
	rows, err := database.MySQL.QueryContext(ctx, query, userId)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	days := make([]global.WorkoutDay, 0)
	for rows.Next() {
		var day global.WorkoutDay
		if err := rows.Scan(&day.ID, &day.UserID, &day.WorkoutPlanID, &day.DayName, &day.FocusArea, &day.TimeStamp, &day.Updated); err != nil {
			return nil, err
		}
		days = append(days, day)
	}
	return days, rows.Err()
}

func GetWorkoutDay(ctx context.Context, id int) (global.WorkoutDay, error) {
	query := `
		SELECT id, user_id, workout_plan_id, day_name, COALESCE(focus_area, ''), created_at, updated_at
		FROM workout_days
		WHERE id = ? AND is_deleted = 0
        AND EXISTS (SELECT 1 FROM workout_plans p WHERE p.id=workout_days.workout_plan_id AND p.user_id=workout_days.user_id AND p.is_deleted=0)
	`
	var workoutDay global.WorkoutDay
	err := database.MySQL.QueryRowContext(ctx, query, id).Scan(&workoutDay.ID, &workoutDay.UserID, &workoutDay.WorkoutPlanID, &workoutDay.DayName, &workoutDay.FocusArea, &workoutDay.TimeStamp, &workoutDay.Updated)
	if err != nil {
		return global.WorkoutDay{}, err
	}
	return workoutDay, nil
}
