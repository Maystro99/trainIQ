package db

import (
	"TrainIQ/pkg/global"
	"database/sql"
	_ "embed"
	"log"
	"os"
	"strconv"
	"time"

	_ "github.com/lib/pq"
)

var initSQL string

func InitDb() {
	var err error

	global.DB, err = sql.Open("postgres", postgresDSN())
	if err != nil {
		log.Fatal("Error opening DB:", err)
	}

	if err = global.DB.Ping(); err != nil {
		log.Fatal("Failed to connect to PostgreSQL:", err)
	}

	global.DB.SetMaxOpenConns(getEnvAsInt("DB_MAX_OPEN_CONNS", 25))
	global.DB.SetMaxIdleConns(getEnvAsInt("DB_MAX_IDLE_CONNS", 25))
	global.DB.SetConnMaxLifetime(5 * time.Minute)
	global.DB.SetConnMaxIdleTime(5 * time.Minute)

	_, err = global.DB.Exec(initSQL)
	if err != nil {
		log.Fatal("Failed to execute SQL from init.sql:", err)
	}

	log.Println("Database initialized successfully")
}

func postgresDSN() string {
	if dsn := os.Getenv("DATABASE_URL"); dsn != "" {
		return dsn
	}

	host := getEnv("DB_HOST", "localhost")
	port := getEnv("DB_PORT", "5432")
	user := getEnv("DB_USER", "postgres")
	password := os.Getenv("DB_PASSWORD")
	name := getEnv("DB_NAME", "trainiq")
	sslMode := getEnv("DB_SSLMODE", "disable")

	return "host=" + host +
		" port=" + port +
		" user=" + user +
		" password=" + password +
		" dbname=" + name +
		" sslmode=" + sslMode
}

func getEnv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func getEnvAsInt(key string, fallback int) int {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}

	parsed, err := strconv.Atoi(value)
	if err != nil {
		log.Printf("Invalid value for %s: %q. Using default %d.", key, value, fallback)
		return fallback
	}

	return parsed
}
