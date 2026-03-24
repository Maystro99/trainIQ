package database

import (
	"database/sql"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

var SQLite *sql.DB

func InitSQLite() {
	if err := os.MkdirAll("data", os.ModePerm); err != nil {
		log.Fatal("Failed to create data folder:", err)
	}
	var err error

	SQLite, err = sql.Open("sqlite3", "data/cache.db")
	if err != nil {
		log.Println("1")
		log.Fatal(err)
	}

	runSQLFile(SQLite, schemaPath("sql/init_sqlite.sql"))
}
