package main

import (
	"TrainIQ/pkg/db"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/httpx"
	"log"
	"net/http"
	"os"
)

func main() {
	db.InitDb()
	defer global.DB.Close()

	serverPort := ":8080"
	dbPort := os.Getenv("DB_PORT")
	if dbPort == "" {
		dbPort = "5432"
	}
	httpx.Routes()
	log.Println("Server running on http://localhost" + serverPort)
	log.Println("Database connected on port:", dbPort)

	log.Fatal(http.ListenAndServe(serverPort, nil))
}
