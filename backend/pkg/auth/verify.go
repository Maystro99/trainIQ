package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"fmt"
	"log"
	"math/rand"
	"net/http"

	"strings"
	"time"
)

/*
	{
		"email":"",
		"token":""
	}
*/
func VerifyHandler(w http.ResponseWriter, r *http.Request) {
	err := middleware.IPThrottleMW(r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Verify)
		return
	}

	var req global.VerifyRequest
	if err := responses.JsonRequest(w, r, global.Verify, &req); err != nil {
		return
	}

	global.Mu.Lock()
	pending, exists := global.PendingUsers[strings.ToLower(req.Email)]
	global.Mu.Unlock()

	if !exists {
		responses.JsonResponse(w, global.Verify, "No pending verification", http.StatusBadRequest)
		return
	}

	if time.Now().After(pending.Expires) {
		responses.JsonResponse(w, global.Verify, "Verification code expired", http.StatusBadRequest)
		return
	}

	if pending.Token != req.Token {
		responses.JsonResponse(w, global.Verify, "Invalid verification code", http.StatusBadRequest)
		return
	}
	if err := queries.AddUser(pending.Username, pending.Email, pending.Password); err != nil {
		responses.DBError(w, err, global.Verify)
		return
	}

	global.Mu.Lock()
	delete(global.PendingUsers, strings.ToLower(req.Email))
	global.Mu.Unlock()

	responses.SuccussCreated(w, global.Verify)
}

/*
	{
		"email":"",
	}
*/
func ResendCodeHandler(w http.ResponseWriter, r *http.Request) {
	err := middleware.IPThrottleMW(r)
	if err != nil {
		http.Error(w, err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Resend)
		return
	}

	var req global.ResendCodeRequest
	if err := responses.JsonRequest(w, r, global.Resend, &req); err != nil {
		return
	}

	global.Mu.Lock()
	email := strings.ToLower(req.Email)
	pending, exists := global.PendingUsers[email]
	global.Mu.Unlock()

	if !exists {
		responses.JsonResponse(w, global.Resend, "Email not found. Please register again.", http.StatusBadRequest)
		return
	}

	if time.Until(pending.Expires) > time.Second*60 {
		log.Println(time.Until(pending.Expires), time.Second*60)
		responses.JsonResponse(w, global.Resend, "Wait 30 seconds to resend", http.StatusForbidden)
		return
	}

	rng := rand.New(rand.NewSource(time.Now().UnixNano()))

	token := fmt.Sprintf("%04d", rng.Intn(10000))
	expiry := time.Now().Add(90 * time.Second)

	pending.Token = token
	pending.Expires = expiry

	global.Mu.Lock()
	global.PendingUsers[email] = pending
	global.Mu.Unlock()

	if err := verificationEmailSender(email, token); err != nil {
		responses.InternalError(w, err, global.Resend)
		return
	}

	responses.SuccussOK(w, global.Resend)
}
