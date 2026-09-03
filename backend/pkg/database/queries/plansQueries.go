package queries

import "TrainIQ/pkg/database"

func AddPlan(userId, totalCalories, protien, carb, fat int) error {
	query := `
		INSERT INTO fitness_app.plans (user_id, daily_calories, protein_g, carbs_g, fats_g)
		VALUES (?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.Exec(query, userId, totalCalories, protien, carb, fat)
	return err
}
