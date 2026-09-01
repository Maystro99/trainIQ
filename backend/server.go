package main

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/httpx"
	"log"
	"net/http"
)

func main() {
	database.InitMySQL()
	database.InitSQLite()
	database.SyncAll()
	httpx.Routes()
	serverPort := ":9090"
	log.Println("Server running on http://localhost:" + serverPort)
	log.Fatal(http.ListenAndServe(serverPort, nil))
}
