package queries

import "database/sql"

// GetWorkoutDaySettings locks the plan until the schedule transaction completes.
func GetWorkoutDaySettings(tx *sql.Tx, workoutPlanID int) (string, int, error) {
	query := `
		SELECT type, days_per_week
		FROM fitness_app.workout_plans
		WHERE id = ? AND is_deleted = 0
		FOR UPDATE
	`
	var split string
	var trainingDays int
	err := tx.QueryRow(query, workoutPlanID).Scan(&split, &trainingDays)
	return split, trainingDays, err
}

// SaveWorkoutDay inserts a missing day or optionally updates an existing day.
// Call after GetWorkoutDaySettings in the same transaction to prevent duplicates.
func SaveWorkoutDay(tx *sql.Tx, workoutPlanID int, dayName, focus string, update bool) error {
	query := `
		SELECT id
		FROM fitness_app.workout_days
		WHERE workout_plan_id = ? AND day_name = ? AND is_deleted = 0
	`
	var dayID int
	err := tx.QueryRow(query, workoutPlanID, dayName).Scan(&dayID)
	switch {
	case err == sql.ErrNoRows:
		query = `
			INSERT INTO fitness_app.workout_days (workout_plan_id, day_name, focus_area)
			VALUES (?, ?, ?)
		`
		_, err = tx.Exec(query, workoutPlanID, dayName, focus)
	case err != nil:
		return err
	case update:
		query = `
			UPDATE fitness_app.workout_days
			SET focus_area = ?, sync_version = sync_version + 1
			WHERE id = ?
		`
		_, err = tx.Exec(query, focus, dayID)
	}
	return err
}
