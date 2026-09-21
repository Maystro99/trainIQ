package chatBot

import (
	"TrainIQ/pkg/global"
	"net/http"
)

func ChatBotHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case global.MethodQuery:
		handleQuery(w, r)
	case http.MethodPost:
		handlePost(w, r)
	}
}
