package middleware

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"errors"
	"log"
	"net/http"
)

func AuthMW(r *http.Request) (global.SessionToken, error) {
	cookie, err := r.Cookie("session")
	if err != nil {
		return global.SessionToken{}, errors.New("Cannot Get User Cookie")
	}

	session, err := queries.GetSessionByToken(cookie.Value)
	if err != nil {
		return global.SessionToken{}, errors.New("Cannot Get Token Information")
	}
	if session.Browser != r.UserAgent() {
		err := queries.DeleteSessionByToken(session.Token)
		if err != nil {
			log.Println(err)
		}
		return global.SessionToken{}, errors.New("Invalid Token Information")
	}
	return session, nil
}
