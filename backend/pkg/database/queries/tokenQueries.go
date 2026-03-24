package queries

import (
	"TrainIQ/pkg/global"
	"log"
)

func GetSessionByToken(token string) (global.SessionToken, error) {
	var session global.SessionToken
	query :=
		`
	SELECT user_id, token, browser, created_at FROM tokens WHERE token = ?
	`

	err := global.DB.QueryRow(query, token).Scan(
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
	query := "DELETE FROM tokens WHERE token = ?"

	_, err := global.DB.Exec(query, token)

	if err != nil {
		log.Println("DeleteSessionByToken()", "- token:", token, "- ERROR:", err)
		return err
	}
	return nil
}
