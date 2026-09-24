package middleware

import (
	"net/http"
	"os"
	"strings"
)

// Native clients without Origin are allowed; browsers must match an explicit origin.
func trustedOrigin(origin string) bool {
	if origin == "" {
		return true
	}
	origins := os.Getenv("CORS_ALLOWED_ORIGINS")
	if origins == "" {
		origins = "http://localhost:8081,http://localhost:5173,http://localhost:5137"
	}
	for _, allowed := range strings.Split(origins, ",") {
		if origin == strings.TrimSpace(allowed) && origin != "null" && origin != "*" {
			return true
		}
	}
	return false
}
func HeadersMW(w http.ResponseWriter, r *http.Request) http.ResponseWriter {
	w.Header().Add("Vary", "Origin")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	origin := r.Header.Get("Origin")
	if origin != "" && trustedOrigin(origin) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Methods", "POST, QUERY, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	}
	return w
}
