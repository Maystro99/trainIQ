package httpx

import (
	"TrainIQ/pkg/auth"
	"TrainIQ/pkg/middleware"
	"net/http"
)

func Routes() {
	http.HandleFunc("/api/login", middleware.PublicApply(auth.LoginHandler))
	http.HandleFunc("/api/register", middleware.PublicApply(auth.RegisterHandler))
	http.HandleFunc("/api/verify", middleware.PublicApply(auth.VerifyHandler))
	http.HandleFunc("/api/resend", middleware.PublicApply(auth.ResendCodeHandler))
	http.HandleFunc("/api/logout", middleware.Apply(auth.LogoutHandler))

}
