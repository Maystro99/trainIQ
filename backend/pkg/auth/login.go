package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/sessions"
	"log"
	"net/http"
)

/*
	{
		"username":"",
		"password":""
	}
*/
func LoginHandler(w http.ResponseWriter, r *http.Request) {

	err := middleware.IPThrottleMW(r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Login)
		return
	}

	var request struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := responses.JsonRequest(w, r, global.Login, &request); err != nil {
		return
	}
	userId, err := queries.CheckCredential(request.Username, request.Password)
	if err != nil {
		responses.InvalidRequest(w, global.Login)
		return
	}
	token := sessions.GenerateToken(32)

	err = queries.SetSession(userId, token, r.UserAgent())
	if err != nil {
		responses.DBError(w, err, global.Login)
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     "session",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})

	log.Println("userId:", userId)

	responses.SuccussOK(w, global.Login)

}
