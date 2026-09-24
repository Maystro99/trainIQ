package auth

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"crypto/subtle"
	"net/http"
	"strings"
	"time"
)

func VerifyHandler(w http.ResponseWriter, r *http.Request) {
	if err := middleware.IPThrottleMW(r); err != nil {
		w.Header().Set("Retry-After", "1")
		responses.JsonResponse(w, "Error", err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Verify, http.MethodPost)
		return
	}
	var req global.VerifyRequest
	if responses.JsonRequest(w, r, global.Verify, &req) != nil {
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	global.Mu.Lock()
	pending, exists := global.PendingUsers[email]
	message := ""
	switch {
	case !exists:
		message = "No pending verification"
	case pending.Busy:
		message = "Verification is already in progress"
	case time.Now().After(pending.Expires):
		message = "Verification code expired"
		delete(global.PendingUsers, email)
	case pending.Attempts >= 5:
		message = "Too many attempts. Please register again."
	case subtle.ConstantTimeCompare([]byte(pending.Token), []byte(codeHash(req.Token))) != 1:
		pending.Attempts++
		global.PendingUsers[email] = pending
		message = "Invalid verification code"
	default:
		pending.Busy = true
		global.PendingUsers[email] = pending
	}
	global.Mu.Unlock()
	if message != "" {
		responses.JsonResponse(w, global.Verify, message, 400)
		return
	}
	err := queries.AddVerifiedUser(r.Context(), pending.Username, pending.Email, pending.PasswordHash)
	global.Mu.Lock()
	if err == nil {
		delete(global.PendingUsers, email)
	} else {
		pending.Busy = false
		global.PendingUsers[email] = pending
	}
	global.Mu.Unlock()
	if err != nil {
		responses.DBError(w, err, global.Verify)
		return
	}
	responses.SuccussCreated(w, global.Verify)
}

func ResendCodeHandler(w http.ResponseWriter, r *http.Request) {
	if err := middleware.IPThrottleMW(r); err != nil {
		w.Header().Set("Retry-After", "1")
		responses.JsonResponse(w, "Error", err.Error(), http.StatusTooManyRequests)
		return
	}
	if r.Method != http.MethodPost {
		responses.InvalidMethod(w, global.Resend, http.MethodPost)
		return
	}
	var req global.ResendCodeRequest
	if responses.JsonRequest(w, r, global.Resend, &req) != nil {
		return
	}
	code, err := verificationCode()
	if err != nil {
		responses.InternalError(w, err, global.Resend)
		return
	}
	email := strings.ToLower(strings.TrimSpace(req.Email))
	global.Mu.Lock()
	pending, exists := global.PendingUsers[email]
	if !exists || pending.Attempts >= 5 {
		global.Mu.Unlock()
		responses.JsonResponse(w, global.Resend, "Please register again", 400)
		return
	}
	if pending.Busy || time.Since(pending.LastSent) < 30*time.Second {
		global.Mu.Unlock()
		responses.JsonResponse(w, global.Resend, "Wait 30 seconds to resend", 403)
		return
	}
	pending.Busy = true
	global.PendingUsers[email] = pending
	global.Mu.Unlock()
	err = verificationEmailSender(email, code)
	global.Mu.Lock()
	pending.Busy = false
	if err == nil {
		pending.Token = codeHash(code)
		pending.LastSent = time.Now()
		pending.Expires = pending.LastSent.Add(90 * time.Second)
	}
	global.PendingUsers[email] = pending
	global.Mu.Unlock()
	if err != nil {
		responses.InternalError(w, err, global.Resend)
		return
	}
	responses.SuccussOK(w, global.Resend)
}
