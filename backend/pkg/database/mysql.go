package database

import (
	"database/sql"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	_ "github.com/go-sql-driver/mysql"
)

var MySQL *sql.DB

func InitMySQL() {

	dsn := "appuser:apppassword@tcp(127.0.0.1:3306)/fitness_app?charset=utf8mb4&parseTime=True&loc=Local"
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Fatal(err)
	}

	runSQLFile(db, schemaPath("sql/init_mysql.sql"))

	db.Close()

	MySQL, err = sql.Open("mysql", dsn)
	if err != nil {
		log.Fatal(err)
	}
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
