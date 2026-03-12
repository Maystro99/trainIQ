package sessions

import (
	"net/http"
	"time"
)

func SetCookie(w http.ResponseWriter, token string, expiry time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:    "session",
		Value:   token,
		Path:    "/",
		Expires: expiry,
		// HttpOnly: true,
		Secure: false,
	})
}
