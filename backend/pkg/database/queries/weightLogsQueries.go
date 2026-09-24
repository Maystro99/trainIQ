package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
)

func AddWeightLog(ctx context.Context, userId int, weight float64, date, note string) error {
	query := `
		INSERT INTO fitness_app.weight_logs (user_id, weight_kg, log_date, note)
		VALUES (?, ?, ?, ?)
	`
	_, err := database.MySQL.ExecContext(ctx, query, userId, weight, date, note)
	return err
}

func GetWeightLogs(ctx context.Context, userId, before, limit int) ([]global.WeightLog, error) {
	query := `
		SELECT id, user_id, weight_kg, log_date, note, created_at, updated_at
		FROM fitness_app.weight_logs
		WHERE user_id = ? AND is_deleted = 0 AND (? = 0 OR id < ?)
		ORDER BY id DESC LIMIT ?
	`
	rows, err := database.MySQL.QueryContext(ctx, query, userId, before, before, limit)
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

func GetWeightLog(ctx context.Context, id int) (global.WeightLog, error) {
	query := `
		SELECT id, user_id, weight_kg, log_date, note, created_at, updated_at
		FROM fitness_app.weight_logs
		WHERE id = ? AND is_deleted = 0
	`
	var weightLog global.WeightLog
	if err := database.MySQL.QueryRowContext(ctx, query, id).Scan(&weightLog.ID, &weightLog.UserID, &weightLog.Weight, &weightLog.LogDate, &weightLog.Note, &weightLog.TimeStamp, &weightLog.Updated); err != nil {
		return global.WeightLog{}, err
	}
	return weightLog, nil
}
