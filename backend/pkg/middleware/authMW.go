package middleware

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
)

var ErrUnauthenticated = errors.New("Unauthorized")

func AuthError(w http.ResponseWriter, err error) {
	if errors.Is(err, ErrUnauthenticated) {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}
	w.Header().Set("Retry-After", "5")
	http.Error(w, "Authentication service temporarily unavailable", http.StatusServiceUnavailable)
}
func AuthMW(r *http.Request) (global.SessionToken, error) {
	if session, ok := r.Context().Value(sessionKey{}).(global.SessionToken); ok {
		return session, nil
	}
	cookie, err := r.Cookie("session")
	if err != nil || len(cookie.Value) != 64 {
		return global.SessionToken{}, ErrUnauthenticated
	}
	session, err := queries.GetSessionByToken(r.Context(), cookie.Value)
	if errors.Is(err, sql.ErrNoRows) {
		return global.SessionToken{}, ErrUnauthenticated
	}
	if err != nil {
		return global.SessionToken{}, fmt.Errorf("session lookup: %w", err)
	}
	if session.Browser != r.UserAgent() {
		if err := queries.DeleteSessionByToken(r.Context(), session.Token); err != nil {
			return global.SessionToken{}, err
		}
		return global.SessionToken{}, ErrUnauthenticated
	}
	return session, nil
}
