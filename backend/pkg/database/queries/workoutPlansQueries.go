package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

func AddWorkoutPlan(ctx context.Context, userId, trainingDays int, workoutType, goal string) error {
	query := `
		INSERT INTO fitness_app.workout_plans (user_id, type, goal, days_per_week)
		VALUES (?, ?, ?, ?)
	`
	_, err := database.MySQL.ExecContext(ctx, query, userId, workoutType, goal, trainingDays)
	return err
}

func GetWorkoutPlan(ctx context.Context, userId int) (global.WorkouPlan, error) {
	query := `
		SELECT
			id,
			user_id,
			type,
			goal,
			days_per_week,
			created_at,
			updated_at
		FROM fitness_app.workout_plans
		WHERE user_id = ? AND is_deleted = 0
 ORDER BY id DESC LIMIT 1
	`
	var workoutPlan global.WorkouPlan
	err := database.MySQL.QueryRowContext(ctx, query, userId).Scan(&workoutPlan.ID, &workoutPlan.UserID, &workoutPlan.Type, &workoutPlan.Goal, &workoutPlan.Days, &workoutPlan.TimeStamp, &workoutPlan.Updated)
	if err != nil {
		return global.WorkouPlan{}, err
	}
	return workoutPlan, nil
}

func GetWorkoutPlanID(ctx context.Context, userId int) (int, error) {
	query := `
		SELECT id
		FROM fitness_app.workout_plans
		WHERE user_id = ? AND is_deleted = 0
 ORDER BY id DESC LIMIT 1
	`
	var id int
	err := database.MySQL.QueryRowContext(ctx, query, userId).Scan(&id)
	if err != nil {
		return 0, err
	}
	return id, nil
}
