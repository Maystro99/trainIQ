package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"log"
)

func SetSession(userID int, token, browser string) error {
	var exist int
	query := `
		SELECT id
		FROM sessions
		WHERE user_id = ?
	`
	err := database.MySQL.QueryRow(query, userID).Scan(&exist)
	if exist != 0 {
		query = `
			UPDATE sessions
			SET token = ? , browser = ?
			WHERE id = ?
		`
		if _, err = database.MySQL.Exec(query, token, browser, exist); err != nil {
			return err
		}
		return nil
	}
	query = `
		INSERT INTO sessions (user_id, token, browser)
		VALUES(?, ?, ?)
	`
	_, err = database.MySQL.Exec(query, userID, token, browser)
	if err != nil {
		return err
	}
	return nil
}

func GetSessionByToken(token string) (global.SessionToken, error) {
	var session global.SessionToken
	query :=
		`
	SELECT user_id, token, browser, created_at FROM sessions WHERE token = ?
	`

	err := database.MySQL.QueryRow(query, token).Scan(
		&session.UserID,
		&session.Token,
		&session.Browser,
		&session.TimeStamp,
	)

	if err != nil {
		log.Println("GetSessionByToken()", "- userID:", token, "- ERROR:", err)
		return global.SessionToken{}, err
	}

	// if IsExpired(session.Expires) {
	// 	log.Println("GetSessionByToken()", "- userID:", session.UserID, "- token:", session.Token, "- ERROR:", "expired Session DELETED!")
	// 	err = DeleteSessionByToken(session.Token)
	// 	if err != nil {
	// 		log.Println("GetSessionByToken()", "- userID:", session.UserID, "- token:", session.Token, "- ERROR:", err)
	// 		return global.SessionToken{}, err
	// 	}
	// 	return global.SessionToken{}, errors.New("Expired Session Deleted!")
	// }

	return session, nil
}

func DeleteSessionByToken(token string) error {
	query := "DELETE FROM sessions WHERE token = ?"

	_, err := database.MySQL.Exec(query, token)

	if err != nil {
		log.Println("DeleteSessionByToken()", "- token:", token, "- ERROR:", err)
		return err
	}
	return nil
}
