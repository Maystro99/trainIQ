package queries

import (
	"TrainIQ/pkg/global"
	"database/sql"
)

func GetExerciseGenerationDays(tx *sql.Tx, workoutPlanID int) ([]global.WorkoutDay, error) {
	rows, err := tx.Query(`SELECT id, COALESCE(focus_area, '') FROM fitness_app.workout_days
  WHERE workout_plan_id = ? AND is_deleted = 0 ORDER BY id`, workoutPlanID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	days := make([]global.WorkoutDay, 0)
	for rows.Next() {
		var day global.WorkoutDay
		if err := rows.Scan(&day.ID, &day.FocusArea); err != nil {
			return nil, err
		}
		days = append(days, day)
	}
	return days, rows.Err()
}

func HasWorkoutDayExercises(tx *sql.Tx, dayID int) (bool, error) {
	var exists bool
	err := tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM fitness_app.workout_day_exercises
  WHERE workout_day_id = ? AND is_deleted = 0)`, dayID).Scan(&exists)
	return exists, err
}

func GetGenerationExerciseID(tx *sql.Tx, muscleGroup, place string, offset int) (int, error) {
	var id int
	err := tx.QueryRow(`SELECT id FROM fitness_app.exercises
  WHERE muscle_group = ? AND exercise_type = ? AND is_deleted = 0
  ORDER BY id LIMIT 1 OFFSET ?`, muscleGroup, place, offset).Scan(&id)
	return id, err
}

func AddGeneratedWorkoutDayExercise(tx *sql.Tx, dayID, exerciseID, order int) error {
	_, err := tx.Exec(`INSERT INTO fitness_app.workout_day_exercises
  (workout_day_id, exercise_id, sets_count, reps_text, rest_seconds, exercise_order)
  VALUES (?, ?, 3, '8-12', 90, ?)`, dayID, exerciseID, order)
	return err
}
