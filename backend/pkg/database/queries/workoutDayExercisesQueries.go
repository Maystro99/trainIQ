package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

func GetWorkoutDayExercise(ctx context.Context, id int) (global.WorkoutDayExercise, error) {
	query := `
		SELECT id, workout_day_id, exercise_id, COALESCE(sets_count, 0),
		       COALESCE(reps_text, ''), COALESCE(rest_seconds, 0), COALESCE(exercise_order, 0), COALESCE(minutes, '')
		FROM workout_day_exercises
		WHERE id = ? AND is_deleted = 0
	`
	var exercise global.WorkoutDayExercise
	err := database.MySQL.QueryRowContext(ctx, query, id).Scan(
		&exercise.ID, &exercise.WorkoutDayID, &exercise.ExerciseID,
		&exercise.SetsCount, &exercise.RepsText, &exercise.RestSeconds, &exercise.ExerciseOrder, &exercise.Minutes,
	)
	return exercise, err
}

// A zero workoutDayID returns entries from all of the user's active days.
func GetWorkoutDayExercises(ctx context.Context, userID, workoutDayID int) ([]global.WorkoutDayExercise, error) {
	query := `
		SELECT wde.id, wde.workout_day_id, wde.exercise_id, COALESCE(wde.sets_count, 0),
		       COALESCE(wde.reps_text, ''), COALESCE(wde.rest_seconds, 0), COALESCE(wde.exercise_order, 0), COALESCE(wde.minutes, '')
		FROM workout_day_exercises wde
		JOIN workout_days wd ON wd.id = wde.workout_day_id
		WHERE wd.user_id = ? AND wd.is_deleted = 0 AND wde.is_deleted = 0
        AND EXISTS (SELECT 1 FROM workout_plans p WHERE p.id=wd.workout_plan_id AND p.user_id=wd.user_id AND p.is_deleted=0)
	`
	args := []any{userID}
	if workoutDayID != 0 {
		query += " AND wde.workout_day_id = ?"
		args = append(args, workoutDayID)
	}
	query += " ORDER BY wde.workout_day_id, wde.exercise_order, wde.id"
	rows, err := database.MySQL.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	exercises := make([]global.WorkoutDayExercise, 0)
	for rows.Next() {
		var exercise global.WorkoutDayExercise
		if err := rows.Scan(&exercise.ID, &exercise.WorkoutDayID, &exercise.ExerciseID,
			&exercise.SetsCount, &exercise.RepsText, &exercise.RestSeconds, &exercise.ExerciseOrder, &exercise.Minutes); err != nil {
			return nil, err
		}
		exercises = append(exercises, exercise)
	}
	return exercises, rows.Err()
}
