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
	ensureSQLiteExerciseTypeColumn()
}

func ensureSQLiteExerciseTypeColumn() {
	rows, err := SQLite.Query("PRAGMA table_info(exercises)")
	if err != nil {
		log.Fatal("Failed to inspect SQLite exercises table:", err)
	}
	defer rows.Close()

	found := false
	for rows.Next() {
		var cid, notNull, primaryKey int
		var name, columnType string
		var defaultValue any
		if err := rows.Scan(&cid, &name, &columnType, &notNull, &defaultValue, &primaryKey); err != nil {
			log.Fatal("Failed to read SQLite exercises schema:", err)
		}
		if name == "exercise_type" {
			found = true
		}
	}
	if !found {
		if _, err := SQLite.Exec("ALTER TABLE exercises ADD COLUMN exercise_type TEXT NOT NULL DEFAULT 'gym'"); err != nil {
			log.Fatal("Failed to add exercise_type to SQLite:", err)
		}
	}
}
