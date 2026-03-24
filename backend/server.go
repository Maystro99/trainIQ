package main

import (
	"TrainIQ/pkg/database"
	"log"
	"net/http"
)

func main() {
	database.InitMySQL()
	database.InitSQLite()
	database.SyncAll()
	serverPort := ":9090"
	log.Println("Server running on http://localhost:9090")
	log.Fatal(http.ListenAndServe(serverPort, nil))
}
