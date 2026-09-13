package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
)

func AddWorkoutPlan(userId, trainingDays int, workoutType, goal, level string) error {
	query := `
		INSERT INTO fitness_app.workout_plans (user_id, type, goal, days_per_week, level)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.Exec(query, userId, workoutType, goal, trainingDays, level)
	return err
}

func GetWorkoutPlan(userId int) (global.WorkouPlan, error) {
	query := `
		SELECT
			id,
			user_id,
			type,
			goal,
			days_per_week,
			level,
			created_at,
			updated_at
		FROM fitness_app.workout_plans
		WHERE user_id = ? AND is_deleted = 0
	`
	var workoutPlan global.WorkouPlan
	err := database.MySQL.QueryRow(query, userId).Scan(&workoutPlan.ID, &workoutPlan.UserID, &workoutPlan.Type, &workoutPlan.Goal, &workoutPlan.Days, &workoutPlan.Level, &workoutPlan.TimeStamp, &workoutPlan.Updated)
	if err != nil {
		return global.WorkouPlan{}, err
	}
	return workoutPlan, nil
}

func GetWorkoutPlanID(userId int) (int, error) {
	query := `
		SELECT id
		FROM fitness_app.workout_plans
		WHERE user_id = ? AND is_deleted = 0
	`
	var id int
	err := database.MySQL.QueryRow(query, userId).Scan(&id)
	if err != nil {
		return 0, err
	}
	return id, nil
}
