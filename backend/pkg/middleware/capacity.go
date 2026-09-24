package middleware

import (
	"fmt"
	"net/http"
	"os"
	"strconv"
)

// Admission is immediate: a saturated service does not accumulate a waiting queue.
var apiSlots = make(chan struct{}, 100)
var authSlots = make(chan struct{}, 16)
var chatSlots = make(chan struct{}, 32)

// ConfigureCapacity must run once, before serving requests.
func ConfigureCapacity() error {
	for _, setting := range []struct {
		name        string
		destination *chan struct{}
	}{
		{"API_MAX_IN_FLIGHT", &apiSlots},
		{"AUTH_MAX_IN_FLIGHT", &authSlots},
		{"CHAT_MAX_IN_FLIGHT", &chatSlots},
	} {
		if value := os.Getenv(setting.name); value != "" {
			limit, err := strconv.Atoi(value)
			if err != nil || limit < 1 || limit > 10000 {
				return fmt.Errorf("%s must be an integer between 1 and 10000", setting.name)
			}
			*setting.destination = make(chan struct{}, limit)
		}
	}
	return nil
}

func admissionSlots(r *http.Request, authenticated bool) chan struct{} {
	if !authenticated {
		return authSlots
	}
	if r.URL.Path == "/api/chat" && r.Method == http.MethodPost {
		return chatSlots
	}
	return apiSlots
}
