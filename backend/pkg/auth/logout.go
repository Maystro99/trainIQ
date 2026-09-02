package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
	{
		"userId":1
	}
*/
func LogoutHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Logout)
		return
	}
	var request global.User
	if err := responses.JsonRequest(w, r, global.Logout, &request); err != nil {
		return
	}
	session, _ := middleware.AuthMW(r)
	if request.ID != session.UserID {
		responses.Forbidden(w, global.Logout)
		return
	}
	if err := queries.DeleteSessionByToken(session.Token); err != nil {
		responses.DBError(w, err, global.Logout)
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
	})
	responses.SuccussOK(w, global.Logout)

}
