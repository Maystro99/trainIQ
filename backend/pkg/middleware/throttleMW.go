package middleware

import (
	"TrainIQ/pkg/global"
	"context"
	"errors"
	"golang.org/x/time/rate"
	"net"
	"net/http"
	"sync"
	"time"
)

type clientLimiter struct {
	limiter  *rate.Limiter
	lastSeen time.Time
}

var limiters = make(map[any]clientLimiter)
var mu sync.Mutex

func allow(key any, requestsPerSecond rate.Limit, burst int) bool {
	mu.Lock()
	defer mu.Unlock()
	client, exists := limiters[key]
	if !exists {
		if len(limiters) >= 100000 {
			return false
		}
		client.limiter = rate.NewLimiter(requestsPerSecond, burst)
	}
	client.lastSeen = time.Now()
	limiters[key] = client
	return client.limiter.Allow()
}
func CleanupLimiters(ctx context.Context) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			mu.Lock()
			for key, client := range limiters {
				if now.Sub(client.lastSeen) > 5*time.Minute {
					delete(limiters, key)
				}
			}
			mu.Unlock()
		}
	}
}
func ThrottleMW(session global.SessionToken) error {
	if !allow(session.UserID, 5, 12) {
		return errors.New("Too many requests")
	}
	return nil
}
func IPThrottleMW(r *http.Request) error {
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return errors.New("Invalid Remote Address")
	}
	if !allow(ip, 2, 3) {
		return errors.New("Too many requests")
	}
	return nil
}
