package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"fmt"
	"math/rand"
	"net/http"
	"strings"
	"time"
)

/*
	{
		"email":"",
		"useranme":"",
		"password":""
	}
*/
func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	err := middleware.IPThrottleMW(r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusTooManyRequests)
		return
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
	if _, valid := validators.IsValidRegister(request.Username, request.Email, request.Password); !valid {
		responses.InvalidRequest(w, global.Register)
		return
	}

	exists, _, err := queries.CheckUserExists(request.Username, request.Email)
	if err != nil {
		responses.DBError(w, err, global.Register)
		return
	}
	if exists {
		responses.InvalidRequest(w, global.Register)
		return
	}

	rng := rand.New(rand.NewSource(time.Now().UnixNano()))
	token := fmt.Sprintf("%04d", rng.Intn(10000))
	expiry := time.Now().Add(90 * time.Second)
	modifyUsername := strings.ToLower(request.Username)
	modifyEmail := strings.ToLower(request.Email)

	global.Mu.Lock()
	global.PendingUsers[modifyEmail] = global.PendingUser{
		Username: modifyUsername,
		Email:    modifyEmail,
		Password: request.Password,
		Token:    token,
		Expires:  expiry,
	}
	global.Mu.Unlock()
	if err := verificationEmailSender(request.Email, token); err != nil {
		global.Mu.Lock()
		delete(global.PendingUsers, modifyEmail)
		global.Mu.Unlock()
		responses.InternalError(w, err, global.Register)
		return
	}
	responses.SuccussOK(w, global.Register)
}
