package chatBot

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/responses"
	"net/http"
)

const path = "Chatbot"

func ChatBotHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case global.MethodQuery:
		handleQuery(w, r)
	case http.MethodPost:
		handlePost(w, r)
	default:
		responses.InvalidMethod(w, path, http.MethodPost, global.MethodQuery)
	}
}
