package chatBot

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"context"
	"net/http"
	"time"
)

/*
Latest messages:
{}

Older messages:

	{
	 "limit": 10,
	 "before": 123
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Limit  int   `json:"limit"`
		Before int64 `json:"before"`
	}
	request.Limit = 10
	r.Body = http.MaxBytesReader(w, r.Body, global.ChatRequestLimit)
	if err := responses.StrictJsonRequest(w, r, path, &request); err != nil {
		return
	}
	if !validators.IsValidChatHistory(request.Limit, request.Before) {
		responses.InvalidRequest(w, path)
		return
	}
	session, err := middleware.AuthMW(r)
	if err != nil {
		responses.JsonResponse(w, path, "Unauthorized", http.StatusUnauthorized)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	messages, err := queries.GetChatMessages(ctx, session.UserID, request.Before, request.Limit)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, messages, path)
}
