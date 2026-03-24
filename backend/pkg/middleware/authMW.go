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

// returns true if the user role is a moderator or above
// func IsModerator(userID int) bool {
// 	role, err := queries.GetUserRole(userID)
// 	if err != nil {
// 		return false
// 	}

// 	if !slices.Contains([]string{global.ModeratorRole, global.AdminRole, global.OwnerRole}, role) {
// 		return false
// 	}

// 	return true
// }

// returns true if the user role is an admin or above
// func IsAdmin(userID int) bool {
// 	role, err := queries.GetUserRole(userID)
// 	if err != nil {
// 		return false
// 	}

// 	if !slices.Contains([]string{global.AdminRole, global.OwnerRole}, role) {
// 		return false
// 	}

// 	return true
// }

// returns true if the user role is an owner
// func IsOwner(userID int) bool {
// 	role, err := queries.GetUserRole(userID)
// 	if err != nil {
// 		return false
// 	}
// 	return global.OwnerRole == role
// }
