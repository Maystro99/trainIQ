package chatBot

import (
	"TrainIQ/pkg/global"
	"net/http"
)

const path = "Chatbot"

func ChatBotHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case global.MethodQuery:
		handleQuery(w, r)
	case http.MethodPost:
		handlePost(w, r)
	}
}
