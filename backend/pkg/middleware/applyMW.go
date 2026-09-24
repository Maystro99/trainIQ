package middleware

import (
	"context"
	"net/http"
	"time"
)

type sessionKey struct{}

func wrap(handler http.HandlerFunc, authenticated bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w = HeadersMW(w, r)
		if !trustedOrigin(r.Header.Get("Origin")) {
			http.Error(w, "Origin not allowed", http.StatusForbidden)
			return
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		timeout := 15 * time.Second
		if r.URL.Path == "/api/chat" {
			timeout = 65 * time.Second
		}
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		r = r.WithContext(ctx)
		if authenticated {
			session, err := AuthMW(r)
			if err != nil {
				AuthError(w, err)
				return
			}
			if err := ThrottleMW(session); err != nil {
				w.Header().Set("Retry-After", "1")
				http.Error(w, err.Error(), http.StatusTooManyRequests)
				return
			}
			r = r.WithContext(context.WithValue(ctx, sessionKey{}, session))
		}
		handler(w, r)
	}
}
func Apply(handler func(http.ResponseWriter, *http.Request)) func(http.ResponseWriter, *http.Request) {
	return wrap(handler, true)
}
func PublicApply(handler func(http.ResponseWriter, *http.Request)) func(http.ResponseWriter, *http.Request) {
	return wrap(handler, false)
}
