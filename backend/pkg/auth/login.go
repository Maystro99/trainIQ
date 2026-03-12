package auth

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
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
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Login)
		return
	}

	var req global.LoginRequest
	if err := responses.JsonRequest(w, r, global.Login, &req); err != nil {
		return
	}
	// userId, err := queries.CheckCredential(req.Username, req.Password)
	// if err != nil {
	// 	responses.InvalidRequest(w, global.Login)
	// 	return
	// }
	// token := sessions.GenerateToken(32)
	// expiry := time.Now().Add(14 * 24 * time.Hour) // ! should be no expire session (remove it after logout only)

	// sessions.SetCookie(w, token, expiry)

	// err = queries.SetSession(userId, token, r.UserAgent())
	// if err != nil {
	// 	responses.DBError(w, err, global.Login)
	// 	return
	// }

	// log.Println("userId:", userId)

	responses.SuccussOK(w, global.Login)

}
