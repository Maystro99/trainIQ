package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"golang.org/x/crypto/bcrypt"
	"net/http"
	"strings"
	"time"
)

func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	if err := middleware.IPThrottleMW(r); err != nil {
		w.Header().Set("Retry-After", "1")
		responses.JsonResponse(w, "Error", err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Register, http.MethodPost)
		return
	}
	var request struct {
		Email    string `json:"email"`
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if responses.JsonRequest(w, r, global.Register, &request) != nil {
		return
	}
	request.Email = strings.ToLower(strings.TrimSpace(request.Email))
	request.Username = strings.ToLower(strings.TrimSpace(request.Username))
	if _, valid := validators.IsValidRegister(request.Username, request.Email, request.Password); !valid {
		responses.InvalidRequest(w, global.Register)
		return
	}
	exists, _, err := queries.CheckUserExists(r.Context(), request.Username, request.Email)
	if err != nil {
		responses.DBError(w, err, global.Register)
		return
	}
	if exists {
		responses.JsonResponse(w, global.Register, "Username or email already registered", 409)
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(request.Password), bcrypt.DefaultCost)
	if err != nil {
		responses.InternalError(w, err, global.Register)
		return
	}
	code, err := verificationCode()
	if err != nil {
		responses.InternalError(w, err, global.Register)
		return
	}
	now := time.Now()
	global.Mu.Lock()
	pending, found := global.PendingUsers[request.Email]
	if found && (pending.Busy || now.Sub(pending.LastSent) < 30*time.Second) {
		global.Mu.Unlock()
		responses.JsonResponse(w, global.Register, "Wait 30 seconds before trying again", 429)
		return
	}
	if !found && len(global.PendingUsers) >= 10000 {
		global.Mu.Unlock()
		responses.JsonResponse(w, global.Register, "Service temporarily unavailable", 503)
		return
	}
	global.PendingUsers[request.Email] = global.PendingUser{Username: request.Username, Email: request.Email, PasswordHash: hash, Token: codeHash(code), Expires: now.Add(90 * time.Second), LastSent: now, Busy: true}
	global.Mu.Unlock()
	err = verificationEmailSender(request.Email, code)
	global.Mu.Lock()
	if err != nil {
		delete(global.PendingUsers, request.Email)
	} else {
		entry := global.PendingUsers[request.Email]
		entry.Busy = false
		global.PendingUsers[request.Email] = entry
	}
	global.Mu.Unlock()
	if err != nil {
		responses.InternalError(w, err, global.Register)
		return
	}
	responses.SuccussOK(w, global.Register)
}
