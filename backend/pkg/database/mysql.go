package database

import (
	"database/sql"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	mysqlDriver "github.com/go-sql-driver/mysql"
)

var MySQL *sql.DB

func InitMySQL() {
	required := []string{"MYSQL_HOST", "MYSQL_PORT", "MYSQL_DATABASE", "MYSQL_USER", "MYSQL_PASSWORD"}
	for _, key := range required {
		if os.Getenv(key) == "" {
			log.Fatalf("%s must be configured", key)
		}
	}
	config := mysqlDriver.Config{
		User:      os.Getenv("MYSQL_USER"),
		Passwd:    os.Getenv("MYSQL_PASSWORD"),
		Net:       "tcp",
		Addr:      os.Getenv("MYSQL_HOST") + ":" + os.Getenv("MYSQL_PORT"),
		DBName:    os.Getenv("MYSQL_DATABASE"),
		Collation: "utf8mb4_unicode_ci",
		ParseTime: true,
		Loc:       time.UTC,
		Params:    map[string]string{"time_zone": "'+00:00'"},
		Timeout:   5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 10 * time.Second,
	}
	dsn := config.FormatDSN()
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Fatal(err)
	}

	runSQLFile(db, schemaPath("sql/init_mysql.sql"))

	if err := migrate(db); err != nil {
		log.Fatal("Database migration failed: ", err)
	}
	db.Close()

	MySQL, err = sql.Open("mysql", dsn)
	if err != nil {
		log.Fatal(err)
	}
	MySQL.SetMaxOpenConns(25)
	MySQL.SetMaxIdleConns(10)
	MySQL.SetConnMaxLifetime(5 * time.Minute)
	MySQL.SetConnMaxIdleTime(time.Minute)

}

func schemaPath(name string) string {
	_, currentFile, _, ok := runtime.Caller(0)
	if !ok {
		log.Fatal("failed to resolve database package path")
	}

	return filepath.Join(filepath.Dir(currentFile), name)
}

func runSQLFile(db *sql.DB, path string) {
	file, err := os.ReadFile(path)
	if err != nil {
		log.Fatal(err)
	}

	queries := strings.Split(string(file), ";")

	for _, q := range queries {

		q = strings.TrimSpace(q)

		if q == "" {
			continue
		}

		_, err := db.Exec(q)
		if err != nil {
			if strings.Contains(err.Error(), "already exists") {
				continue
			}
			log.Fatal(err)
		}
	}
}
