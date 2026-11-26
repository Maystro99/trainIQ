package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

const exerciseColumns = `id, name, muscle_group, COALESCE(equipment, ''),
	COALESCE(difficulty, ''), exercise_type, COALESCE(instructions, ''),
	COALESCE(video_url, ''), COALESCE(created_at, ''), COALESCE(updated_at, '')`

func GetExercise(ctx context.Context, id int) (global.Exercise, error) {
	query := `SELECT ` + exerciseColumns + `
		FROM exercises
		WHERE id = ? AND is_deleted = 0`
	var exercise global.Exercise
	err := database.MySQL.QueryRowContext(ctx, query, id).Scan(
		&exercise.ID, &exercise.Name, &exercise.MuscleGroup, &exercise.Equipment,
		&exercise.Difficulty, &exercise.ExerciseType, &exercise.Instructions,
		&exercise.VideoURL, &exercise.TimeStamp, &exercise.Updated,
	)
	if err != nil {
		return global.Exercise{}, err
	}
	return exercise, nil
}

// GetExercises pages a muscle group's exercises. A non-empty place ("gym" or
// "home") narrows the list to that exercise_type.
func GetExercises(ctx context.Context, muscleGroup, place string, lastId, steps int) ([]global.Exercise, error) {
	query := `SELECT ` + exerciseColumns + `
		FROM exercises
		WHERE muscle_group = ? AND (? = '' OR exercise_type = ?) AND id > ? AND is_deleted = 0
		ORDER BY id ASC
		LIMIT ?`
	rows, err := database.MySQL.QueryContext(ctx, query, muscleGroup, place, place, lastId, steps)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	exercises := []global.Exercise{}
	for rows.Next() {
		var exercise global.Exercise
		if err := rows.Scan(
			&exercise.ID, &exercise.Name, &exercise.MuscleGroup, &exercise.Equipment,
			&exercise.Difficulty, &exercise.ExerciseType, &exercise.Instructions,
			&exercise.VideoURL, &exercise.TimeStamp, &exercise.Updated,
		); err != nil {
			return nil, err
		}
		exercises = append(exercises, exercise)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return exercises, nil
}
