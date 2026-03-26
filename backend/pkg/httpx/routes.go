package httpx

import (
	"TrainIQ/pkg/auth"
	"TrainIQ/pkg/middleware"
	"net/http"
)

func Routes() {
	http.HandleFunc("/api/login", middleware.PublicApply(auth.LoginHandler))
	http.HandleFunc("/api/register", middleware.PublicApply(auth.RegisterHandler))
	http.HandleFunc("/api/logout", middleware.Apply(auth.LogoutHandler))

}
