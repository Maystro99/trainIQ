package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
	"strings"
)

func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	err := middleware.IPThrottleMW(r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusTooManyRequests)
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Register)
		return
	}
	var request struct {
		Email    string `json:"email"`
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := responses.JsonRequest(w, r, global.Register, &request); err != nil {
		return
	}
	if err := queries.AddUser(strings.ToLower(request.Username), request.Email, request.Password); err != nil {
		responses.DBError(w, err, global.Register)
		return
	}
	responses.SuccussOK(w, global.Register)
}
