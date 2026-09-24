package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/sessions"
	"errors"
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
		w.Header().Set("Retry-After", "1")
		responses.JsonResponse(w, "Error", err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Login, http.MethodPost)
		return
	}

	var request struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := responses.JsonRequest(w, r, global.Login, &request); err != nil {
		return
	}
	userId, err := queries.CheckCredential(r.Context(), request.Username, request.Password)
	if err != nil {
		if errors.Is(err, queries.ErrCredentials) {
			responses.InvalidRequest(w, global.Login)
		} else {
			responses.DBError(w, err, global.Login)
		}
		return
	}
	token := sessions.GenerateToken(32)

	err = queries.SetSession(r.Context(), userId, token, r.UserAgent())
	if err != nil {
		responses.DBError(w, err, global.Login)
		return
	}
	http.SetCookie(w, sessions.Cookie(r, token))
	log.Println("userId:", userId)
	responses.SuccussOK(w, global.Login)

}
