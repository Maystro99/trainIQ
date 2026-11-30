package database

import (
	"database/sql"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

var SQLite *sql.DB

func InitSQLite() {
	if err := os.MkdirAll("data", 0700); err != nil {
		log.Fatal("Failed to create data folder:", err)
	}
	file, err := os.OpenFile("data/cache.db", os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		log.Fatal("Failed to secure snapshot file: ", err)
	}
	if err = file.Chmod(0600); err != nil {
		file.Close()
		log.Fatal("Failed to secure snapshot permissions: ", err)
	}
	if err = file.Close(); err != nil {
		log.Fatal(err)
	}

	SQLite, err = sql.Open("sqlite3", "data/cache.db")
	if err != nil {
		log.Println("1")
		log.Fatal(err)
	}

	runSQLFile(SQLite, schemaPath("sql/init_sqlite.sql"))
	ensureSQLiteExerciseTypeColumn()
	ensureSQLiteDurationColumn()
}

func ensureSQLiteDurationColumn() {
	rows, err := SQLite.Query("PRAGMA table_info(exercise_logs)")
	if err != nil {
		log.Fatal("Failed to inspect SQLite exercise_logs table:", err)
	}
	found := false
	for rows.Next() {
		var cid, notNull, primaryKey int
		var name, columnType string
		var defaultValue any
		if err := rows.Scan(&cid, &name, &columnType, &notNull, &defaultValue, &primaryKey); err != nil {
			rows.Close()
			log.Fatal("Failed to read SQLite exercise_logs schema:", err)
		}
		if name == "duration_minutes" {
			found = true
		}
	}
	rows.Close()
	if !found {
		if _, err := SQLite.Exec("ALTER TABLE exercise_logs ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 0"); err != nil {
			log.Fatal("Failed to add duration_minutes to SQLite:", err)
		}
	}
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
