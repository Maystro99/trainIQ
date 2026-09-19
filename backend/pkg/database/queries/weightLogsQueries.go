package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
)

func AddWeightLog(userId int, weight float64, date, note string) error {
	query := `
		INSERT INTO fitness_app.weight_logs (user_id, weight_kg, log_date, note)
		VALUES (?, ?, ?, ?)
	`
	_, err := database.MySQL.Exec(query, userId, weight, date, note)
	return err
}

func GetWeightLogs(userId int) ([]global.WeightLog, error) {
	query := `
		SELECT id, user_id, weight_kg, log_date, note, created_at, updated_at
		FROM fitness_app.weight_logs
		WHERE user_id = ? AND is_deleted = 0
		ORDER BY id DESC
	`
	rows, err := database.MySQL.Query(query, userId)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	weightLogs := make([]global.WeightLog, 0)
	for rows.Next() {
		var weightLog global.WeightLog
		if err := rows.Scan(&weightLog.ID, &weightLog.UserID, &weightLog.Weight, &weightLog.LogDate, &weightLog.Note, &weightLog.TimeStamp, &weightLog.Updated); err != nil {
			return nil, err
		}
		weightLogs = append(weightLogs, weightLog)
	}
	return weightLogs, rows.Err()
}

func GetWeightLog(id int) (global.WeightLog, error) {
	query := `
		SELECT id, user_id, weight_kg, log_date, note, created_at, updated_at
		FROM fitness_app.weight_logs
		WHERE id = ? AND is_deleted = 0
	`
	var weightLog global.WeightLog
	if err := database.MySQL.QueryRow(query, id).Scan(&weightLog.ID, &weightLog.UserID, &weightLog.Weight, &weightLog.LogDate, &weightLog.Note, &weightLog.TimeStamp, &weightLog.Updated); err != nil {
		return global.WeightLog{}, err
	}
	return weightLog, nil
}
