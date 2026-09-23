package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
	"database/sql"
	"errors"
)

var ErrChatLimit = errors.New("hourly chat limit reached")

// AddChatMessage persists accepted input before contacting the provider. Locking
// the user row makes the rolling quota atomic across server processes and sessions.
func AddChatMessage(ctx context.Context, userID int, message string) (int64, error) {
	tx, err := database.MySQL.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	var id int
	if err = tx.QueryRowContext(ctx, "SELECT id FROM fitness_app.users WHERE id = ? AND is_deleted = 0 FOR UPDATE", userID).Scan(&id); err != nil {
		return 0, err
	}
	var count int
	err = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM fitness_app.chat_messages WHERE user_id = ? AND sender = 'user' AND created_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 HOUR)`, userID).Scan(&count)
	if err != nil {
		return 0, err
	}
	if count >= global.ChatHourlyLimit {
		return 0, ErrChatLimit
	}
	result, err := tx.ExecContext(ctx, "INSERT INTO fitness_app.chat_messages (user_id, sender, message) VALUES (?, 'user', ?)", userID, message)
	if err != nil {
		return 0, err
	}
	messageID, err := result.LastInsertId()
	if err != nil {
		return 0, err
	}
	if err = tx.Commit(); err != nil {
		return 0, err
	}
	return messageID, nil
}

func AddChatReply(ctx context.Context, userID int, message string) error {
	_, err := database.MySQL.ExecContext(ctx, "INSERT INTO fitness_app.chat_messages (user_id, sender, message) VALUES (?, 'assistant', ?)", userID, message)
	return err
}

// Returns the selected page in chronological order; before=0 selects the latest page.
func GetChatMessages(ctx context.Context, userID int, before int64, limit int) ([]global.ChatMessage, error) {
	rows, err := database.MySQL.QueryContext(ctx, `SELECT id, sender, message, created_at FROM fitness_app.chat_messages
 WHERE user_id = ? AND is_deleted = 0 AND (? = 0 OR id < ?) AND sender IN ('user', 'assistant') ORDER BY id DESC LIMIT ?`, userID, before, before, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	messages := make([]global.ChatMessage, 0)
	for rows.Next() {
		var message global.ChatMessage
		if err := rows.Scan(&message.ID, &message.Sender, &message.Message, &message.CreatedAt); err != nil {
			return nil, err
		}
		messages = append(messages, message)
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}
	for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
		messages[i], messages[j] = messages[j], messages[i]
	}
	return messages, nil
}
