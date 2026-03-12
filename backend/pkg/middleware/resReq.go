package middleware

import (
	"encoding/json"
	"net/http"
)

func JsonResponse(w http.ResponseWriter, path string, message string, code int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(map[string]string{
		path: message,
	})
}

func JsonRequest(w http.ResponseWriter, r *http.Request, path string, req any) error {
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JsonResponse(w, path, "Invalid JSON", http.StatusBadRequest)
		return err
	}
	return nil
}
