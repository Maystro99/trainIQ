package middleware

import (
	"TrainIQ/pkg/global"
	"errors"
	"net"
	"net/http"

	// "log"

	"sync"
	"time"

	"golang.org/x/time/rate"
)

// var (
// 	clients   = make(map[string]time.Time) // {192.168.20.20:(time since last Request)}
// 	clientsMu sync.Mutex
// )

// func throttleMW(w http.ResponseWriter, r *http.Request) error {
// 	clientsMu.Lock()
// 	defer clientsMu.Unlock()
// 	// log.Println(clients)

// 	ip := strings.Split(r.RemoteAddr, ":")[0]
// 	if lastRequest, found := clients[ip]; found && time.Since(lastRequest) < time.Second {
// 		http.Error(w, "Too many requests", http.StatusTooManyRequests)
// 		return errors.New("Blocked")
// 	}
// 	clients[ip] = time.Now()
// 	return nil
// }

var (
	limiters = make(map[any]*rate.Limiter)
	mu       sync.Mutex
)

func getLimiter(key any) *rate.Limiter {
	mu.Lock()
	defer mu.Unlock()
	limiter, exists := limiters[key]
	if !exists {
		limiter = rate.NewLimiter(2, 3)
		limiters[key] = limiter
	}
	return limiter
}

func StartLimiterCleanup() {
	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		defer ticker.Stop()

		for range ticker.C {
			mu.Lock()
			for ip, limiter := range limiters {
				if limiter.Tokens() == float64(limiter.Burst()) {
					delete(limiters, ip)
				}
			}
			mu.Unlock()
		}
	}()
}

func ThrottleMW(session global.SessionToken) error {
	Limiter := getLimiter(session.UserID)
	if !Limiter.Allow() {
		return errors.New("Too many requests")
	}
	return nil
}

func IPThrottleMW(r *http.Request) error {
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return errors.New("Invalid Remote Address")
	}
	Limiter := getLimiter(ip)
	if !Limiter.Allow() {
		return errors.New("Too many requests")
	}
	return nil
}
