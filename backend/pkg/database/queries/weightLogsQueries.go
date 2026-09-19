package queries

import "TrainIQ/pkg/database"

func AddWeightLog(userId int, weight float64, date, note string) error {
	query := `
		INSERT INTO fitness_app.weight_logs (user_id, weight_kg, log_date, note)
		VALUES (?, ?, ?, ?)
	`
	_, err := database.MySQL.Exec(query, userId, weight, date, note)
	return err
}
