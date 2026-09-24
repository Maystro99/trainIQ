package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
)

func sessionDigest(token string) string {
	digest := sha256.Sum256([]byte(token))
	return hex.EncodeToString(digest[:])
}

func SetSession(ctx context.Context, userID int, token, browser string) error {
	result, err := database.MySQL.ExecContext(ctx, `INSERT INTO sessions (user_id, token, browser, token_hashed)
 SELECT id, ?, ?, 1 FROM users WHERE id = ? AND is_deleted = 0
 ON DUPLICATE KEY UPDATE token = VALUES(token), token_hashed = 1, browser = VALUES(browser),
 created_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP, is_deleted = 0`, sessionDigest(token), browser, userID)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err == nil && n == 0 {
		return sql.ErrNoRows
	}
	return err
}
func GetSessionByToken(ctx context.Context, token string) (global.SessionToken, error) {
	var session global.SessionToken
	err := database.MySQL.QueryRowContext(ctx, `SELECT s.user_id, s.browser, s.created_at
 FROM sessions s JOIN users u ON u.id=s.user_id
 WHERE s.token=? AND s.token_hashed=1 AND s.is_deleted=0 AND u.is_deleted=0
 AND s.created_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 24 HOUR)`, sessionDigest(token)).Scan(&session.UserID, &session.Browser, &session.TimeStamp)
	session.Token = token
	return session, err
}
func DeleteSessionByToken(ctx context.Context, token string) error {
	_, err := database.MySQL.ExecContext(ctx, "DELETE FROM sessions WHERE token = ? AND token_hashed=1", sessionDigest(token))
	return err
}
