package chatBot

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"
)

/*
	{
	 "message": "How should I train today?"
	}
*/
func handlePost(w http.ResponseWriter, r *http.Request) {
	session, err := middleware.AuthMW(r)
	if err != nil {
		responses.JsonResponse(w, path, "Unauthorized", http.StatusUnauthorized)
		return
	}
	var request struct {
		Message          string `json:"message"`
		UTCOffsetMinutes *int   `json:"utc_offset_minutes"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, global.ChatRequestLimit)
	if err := responses.StrictJsonRequest(w, r, path, &request); err != nil {
		return
	}
	request.Message = strings.TrimSpace(request.Message)
	if !validators.IsValidChatMessage(request.Message) || !validators.IsValidChatUTCOffset(request.UTCOffsetMinutes) {
		responses.InvalidRequest(w, path)
		return
	}
	key := strings.TrimSpace(os.Getenv("OPENAI_API"))
	if key == "" {
		key = strings.TrimSpace(os.Getenv("OPENAI_API_KEY"))
	}
	if key == "" {
		responses.JsonResponse(w, path, "Chat service is not configured", http.StatusServiceUnavailable)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	fitness, err := queries.GetChatFitnessContext(ctx, session.UserID)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	snapshot, err := json.Marshal(fitness)
	if err != nil {
		responses.InternalError(w, err, path)
		return
	}
	messageID, err := queries.AddChatMessage(ctx, session.UserID, request.Message)
	if errors.Is(err, queries.ErrChatLimit) {
		w.Header().Set("Retry-After", "3600")
		responses.JsonResponse(w, path, "Limit reached: 30 messages per hour. Please try again later.", http.StatusTooManyRequests)
		return
	}
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	history, err := queries.GetChatMessages(ctx, session.UserID, messageID, 20)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	reply, err := helpers.CreateChatReply(ctx, key, snapshot, history, request.Message, request.UTCOffsetMinutes)
	if err != nil {
		status := http.StatusBadGateway
		if errors.Is(ctx.Err(), context.DeadlineExceeded) {
			status = http.StatusGatewayTimeout
		}
		responses.JsonResponse(w, path, "Your message was saved, but the AI could not reply. Please try again later.", status)
		return
	}
	// Persist a completed answer even if the client disconnects at the end of generation.
	saveCtx, saveCancel := context.WithTimeout(context.WithoutCancel(r.Context()), 5*time.Second)
	defer saveCancel()
	if err := queries.AddChatReply(saveCtx, session.UserID, reply); err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, reply, path)
}
