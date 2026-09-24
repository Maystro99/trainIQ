package queries

import (
	"TrainIQ/pkg/global"
	"context"
	"database/sql"
)

func GetExerciseGenerationDays(ctx context.Context, tx *sql.Tx, workoutPlanID int) ([]global.WorkoutDay, error) {
	rows, err := tx.QueryContext(ctx, `SELECT id, COALESCE(focus_area, '') FROM fitness_app.workout_days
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

func HasWorkoutDayExercises(ctx context.Context, tx *sql.Tx, dayID int) (bool, error) {
	var exists bool
	err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM fitness_app.workout_day_exercises
  WHERE workout_day_id = ? AND is_deleted = 0)`, dayID).Scan(&exists)
	return exists, err
}

func GetGenerationExerciseID(ctx context.Context, tx *sql.Tx, muscleGroup, place string, offset int) (int, error) {
	var id int
	err := tx.QueryRowContext(ctx, `SELECT id FROM fitness_app.exercises
  WHERE muscle_group = ? AND exercise_type = ? AND is_deleted = 0
  ORDER BY id LIMIT 1 OFFSET ?`, muscleGroup, place, offset).Scan(&id)
	return id, err
}

func AddGeneratedWorkoutDayExercise(ctx context.Context, tx *sql.Tx, dayID, exerciseID, order int) error {
	_, err := tx.ExecContext(ctx, `INSERT INTO fitness_app.workout_day_exercises
  (workout_day_id, exercise_id, sets_count, reps_text, rest_seconds, exercise_order)
  VALUES (?, ?, 3, '8-12', 90, ?)`, dayID, exerciseID, order)
	return err
}

// The caller holds the plan lock, so repeated generation cannot duplicate cardio.
func EnsureWorkoutDayCardio(ctx context.Context, tx *sql.Tx, dayID int, place, minutes string) error {
	var exists bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM fitness_app.workout_day_exercises wde
  JOIN fitness_app.exercises e ON e.id = wde.exercise_id
  WHERE wde.workout_day_id = ? AND wde.is_deleted = 0 AND e.muscle_group = 'Cardio')`, dayID).Scan(&exists); err != nil {
		return err
	}
	if exists {
		return nil
	}
	exerciseID, err := GetGenerationExerciseID(ctx, tx, "Cardio", place, 0)
	if err != nil {
		return err
	}
	var order int
	if err := tx.QueryRowContext(ctx, `SELECT COALESCE(MAX(exercise_order), 0) + 1
  FROM fitness_app.workout_day_exercises WHERE workout_day_id = ? AND is_deleted = 0`, dayID).Scan(&order); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO fitness_app.workout_day_exercises
  (workout_day_id, exercise_id, minutes, exercise_order) VALUES (?, ?, ?, ?)`, dayID, exerciseID, minutes, order)
	return err
}
