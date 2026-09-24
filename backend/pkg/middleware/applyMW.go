package middleware

import (
	"TrainIQ/pkg/responses"
	"context"
	"net/http"
	"time"
)

type sessionKey struct{}

func wrap(handler http.HandlerFunc, authenticated bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		observed := &observedResponse{ResponseWriter: w}
		w = observed
		start := time.Now()
		defer func() {
			status := observed.status
			if failure := recover(); failure != nil {
				recordRequest(r.Pattern, http.StatusInternalServerError, time.Since(start))
				panic(failure)
			}
			if status == 0 {
				status = http.StatusOK
			}
			recordRequest(r.Pattern, status, time.Since(start))
		}()
		w = HeadersMW(w, r)
		if !trustedOrigin(r.Header.Get("Origin")) {
			responses.JsonResponse(w, "Error", "Origin not allowed", http.StatusForbidden)
			return
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		slots := admissionSlots(r, authenticated)
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			w.Header().Set("Retry-After", "1")
			responses.JsonResponse(w, "Error", "Service busy; retry later", http.StatusServiceUnavailable)
			return
		}
		timeout := 5 * time.Second
		if !authenticated {
			timeout = 15 * time.Second
		}
		if r.URL.Path == "/api/chat" && r.Method == http.MethodPost {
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
				responses.JsonResponse(w, "Error", err.Error(), http.StatusTooManyRequests)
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
