package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

func AddPlan(ctx context.Context, userId, totalCalories, protien, carb, fat int) error {
	query := `
		INSERT INTO fitness_app.plans (user_id, daily_calories, protein_g, carbs_g, fats_g)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.ExecContext(ctx, query, userId, totalCalories, protien, carb, fat)
	return err
}

func GetPlan(ctx context.Context, userId int) (global.Plan, error) {
	query := `
		SELECT
			id,
			user_id,
			daily_calories,
			protein_g,
			carbs_g,
			fats_g,
			plan_status,
			created_at,
			updated_at
		FROM fitness_app.plans
		WHERE user_id = ? AND is_deleted = 0 AND plan_status = 'active'
 ORDER BY id DESC LIMIT 1
	`
	var plan global.Plan
	err := database.MySQL.QueryRowContext(ctx, query, userId).Scan(&plan.ID, &plan.UserID, &plan.DailyCalories, &plan.Protien, &plan.Carb, &plan.Fat, &plan.Status, &plan.TimeStamp, &plan.Updated)
	if err != nil {
		return global.Plan{}, err
	}
	return plan, nil
}
