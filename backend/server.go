package main

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/httpx"
	"log"
	"net/http"
	"os"

	"github.com/joho/godotenv"
)

// * calculate (calories, protein, carb, fat)
// * plan
// * workout plan
// * exercises
// * workout days
// * workout days exercises
// * weight logs
// * workout logs
// * exercise logs
// ! chatbot messages
func main() {
	if err := godotenv.Load(); err != nil && !os.IsNotExist(err) {
		log.Fatal("Failed to load .env:", err)
	}
	database.InitMySQL()
	added, repaired, err := database.EnsureExercises()
	if err != nil {
		log.Fatal("Failed to seed exercises: ", err)
	}
	log.Printf("Exercise catalog ready (%d added, %d repaired)", added, repaired)
	database.InitSQLite()
	database.SyncAll()
	httpx.Routes()
	serverPort := os.Getenv("SERVER_PORT")
	if serverPort == "" {
		serverPort = "9090"
	}
	serverPort = ":" + serverPort
	log.Println("Server running on http://localhost" + serverPort)
	log.Fatal(http.ListenAndServe(serverPort, nil))
}
