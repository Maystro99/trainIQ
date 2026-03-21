package auth

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/responses"
	"log"
	"net/http"
)

func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Email    string `json:"email"`
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := responses.JsonRequest(w, r, global.Register, &request); err != nil {
		return
	}
	log.Printf("Register Request:%#v\n", request)
}
