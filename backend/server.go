package main

import (
	"TrainIQ/pkg/auth"
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/httpx"
	"TrainIQ/pkg/middleware"
	"context"
	"errors"
	"github.com/joho/godotenv"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	if err := godotenv.Load(); err != nil && !os.IsNotExist(err) {
		log.Fatal("Failed to load .env: ", err)
	}
	if err := middleware.ConfigureCapacity(); err != nil {
		log.Fatal(err)
	}
	database.InitMySQL()
	defer database.MySQL.Close()
	added, repaired, err := database.EnsureExercises()
	if err != nil {
		log.Fatal("Failed to seed exercises: ", err)
	}
	log.Printf("Exercise catalog ready (%d added, %d repaired)", added, repaired)
	// SQLite is an optional snapshot, not an API dependency or a failover database.
	if os.Getenv("SQLITE_SNAPSHOT") == "true" {
		database.InitSQLite()
		defer database.SQLite.Close()
		database.SyncAll()
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go middleware.CleanupLimiters(ctx)
	go auth.CleanupPending(ctx)
	metricsCtx, stopMetrics := context.WithCancel(context.Background())
	metricsDone := make(chan struct{})
	go func() {
		defer close(metricsDone)
		middleware.LogMetrics(metricsCtx, database.MySQL)
	}()
	defer func() { stopMetrics(); <-metricsDone }()
	httpx.Routes()
	port := os.Getenv("SERVER_PORT")
	if port == "" {
		port = "9090"
	}
	server := &http.Server{Addr: ":" + port, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second,
		WriteTimeout: 75 * time.Second, IdleTimeout: 60 * time.Second, MaxHeaderBytes: 16 * 1024}
	shutdownDone := make(chan struct{})
	go func() {
		defer close(shutdownDone)
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 70*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			log.Printf("Server shutdown: %v", err)
			server.Close()
		}
	}()
	log.Printf("Server running on http://localhost:%s", port)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	<-shutdownDone
}
