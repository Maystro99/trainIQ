package middleware

import (
	"context"
	"database/sql"
	"log/slog"
	"net/http"
	"os"
	"runtime"
	"sync"
	"time"
)

var latencyBoundsMS = [...]float64{5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 15000, 65000}

type requestMetrics struct {
	P95UpperMS  any    `json:"p95_upper_ms"`
	Requests    uint64 `json:"requests"`
	Errors      uint64 `json:"server_errors"`
	Throttled   uint64 `json:"throttled"`
	Unavailable uint64 `json:"unavailable"`
	Slow        uint64 `json:"over_1s"`
	// Non-cumulative buckets: the final bucket is above the last bound.
	Latency [13]uint64 `json:"latency_bucket_counts"`
}

var metricsMu sync.Mutex
var routeMetrics = make(map[string]*requestMetrics)

type observedResponse struct {
	http.ResponseWriter
	status int
}

func (w *observedResponse) Unwrap() http.ResponseWriter { return w.ResponseWriter }
func (w *observedResponse) WriteHeader(status int) {
	if status >= 100 && status < 200 {
		w.ResponseWriter.WriteHeader(status)
		return
	}
	if w.status != 0 {
		return
	}
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}
func (w *observedResponse) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(b)
}
func recordRequest(route string, status int, elapsed time.Duration) {
	if route == "" {
		route = "unmatched"
	}
	metricsMu.Lock()
	defer metricsMu.Unlock()
	m := routeMetrics[route]
	if m == nil {
		// Bound memory even if this wrapper is reused with dynamic route labels.
		if len(routeMetrics) >= 64 {
			route = "other"
			m = routeMetrics[route]
		}
		if m == nil {
			m = &requestMetrics{}
			routeMetrics[route] = m
		}
	}
	m.Requests++
	if status >= 500 {
		m.Errors++
	}
	if status == 429 {
		m.Throttled++
	}
	if status == 503 {
		m.Unavailable++
	}
	if elapsed >= time.Second {
		m.Slow++
	}
	ms := float64(elapsed) / float64(time.Millisecond)
	bucket := len(latencyBoundsMS)
	for i, bound := range latencyBoundsMS {
		if ms <= bound {
			bucket = i
			break
		}
	}
	m.Latency[bucket]++
}

// LogMetrics emits aggregate intervals only: no cookies, bodies, user IDs or query strings.
// Database wait counters are cumulative; interval deltas make pool contention visible.
func LogMetrics(ctx context.Context, db *sql.DB) {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	previous := db.Stats()
	start := time.Now()
	emit := func() {
		metricsMu.Lock()
		snapshot := routeMetrics
		routeMetrics = make(map[string]*requestMetrics)
		metricsMu.Unlock()
		for _, m := range snapshot {
			target := (m.Requests*95 + 99) / 100
			var count uint64
			for i, n := range m.Latency {
				count += n
				if count >= target {
					if i < len(latencyBoundsMS) {
						m.P95UpperMS = latencyBoundsMS[i]
					} else {
						m.P95UpperMS = ">65000"
					}
					break
				}
			}
		}
		now := time.Now()
		stats := db.Stats()
		logger.Info("api_metrics", "interval_seconds", now.Sub(start).Seconds(),
			"goroutines", runtime.NumGoroutine(), "routes", snapshot, "latency_bucket_upper_ms", latencyBoundsMS,
			"db_open", stats.OpenConnections, "db_in_use", stats.InUse, "db_idle", stats.Idle,
			"db_max_open", stats.MaxOpenConnections,
			"db_wait_count", stats.WaitCount, "db_wait_count_delta", stats.WaitCount-previous.WaitCount,
			"db_wait_ms_delta", float64(stats.WaitDuration-previous.WaitDuration)/float64(time.Millisecond))
		previous, start = stats, now
	}
	for {
		select {
		case <-ctx.Done():
			emit()
			return
		case <-ticker.C:
			emit()
		}
	}
}
