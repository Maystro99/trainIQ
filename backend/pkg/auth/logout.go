package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/sessions"
	"net/http"
)

/*
	{
		"userId":1
	}
*/
func LogoutHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Logout, http.MethodPost)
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
	if err := queries.DeleteSessionByToken(r.Context(), session.Token); err != nil {
		responses.DBError(w, err, global.Logout)
		return
	}
	http.SetCookie(w, sessions.Cookie(r, ""))
	responses.SuccussOK(w, global.Logout)

}
