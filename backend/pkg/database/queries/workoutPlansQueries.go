package queries

import "TrainIQ/pkg/database"

func AddWorkoutPlans(userId, trainingDays int, workoutType, goal, level string) error {
	query := `
		INSERT INTO fitness_app.workout_plans (user_id, type, goal, days_per_week, level)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.Exec(query, userId, workoutType, goal, trainingDays, level)
	return err
}
