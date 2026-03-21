package db

import (
	"TrainIQ/pkg/global"
	"database/sql"
	_ "embed"
	"fmt"
	"log"
	"os"
	"strconv"
	"strings"
	"time"

	_ "github.com/lib/pq"
)

//go:embed sql/init.sql
var initSQL string

func InitDb() {
	var err error

	global.DB, err = sql.Open("postgres", postgresDSN())
	if err != nil {
		log.Fatal("Error opening DB:", err)
	}

	if err = global.DB.Ping(); err != nil {
		log.Fatal(buildConnectionError(err))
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

func buildConnectionError(err error) error {
	base := fmt.Sprintf("Failed to connect to PostgreSQL: %v", err)

	if strings.Contains(err.Error(), "connect: connection refused") {
		return fmt.Errorf(
			"%s\nStart PostgreSQL on %s:%s or set DATABASE_URL / DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME before running the server.\nIf you use Docker, you can now run: docker compose up -d postgres",
			base,
			getEnv("DB_HOST", "localhost"),
			getEnv("DB_PORT", "5432"),
		)
	}

	return fmt.Errorf("%s\nCheck DATABASE_URL or the DB_* environment variables and try again.", base)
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
