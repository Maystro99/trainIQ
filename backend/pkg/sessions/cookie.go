package sessions

import (
	"net/http"
	"os"
	"time"
)

func Cookie(r *http.Request, token string) *http.Cookie {
	cookie := &http.Cookie{Name: "session", Value: token, Path: "/", HttpOnly: true,
		Secure:   r.TLS != nil || os.Getenv("COOKIE_SECURE") == "true" || os.Getenv("APP_ENV") == "production",
		SameSite: http.SameSiteLaxMode, MaxAge: 86400, Expires: time.Now().Add(24 * time.Hour)}
	if token == "" {
		cookie.MaxAge = -1
		cookie.Expires = time.Unix(1, 0)
	}
	return cookie
}
