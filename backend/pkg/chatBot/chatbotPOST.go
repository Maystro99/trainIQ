package chatBot

import (
	"context"
	"net/http"
	"os"
	"time"

	"TrainIQ/pkg/responses"

	"github.com/openai/openai-go/v3"
	"github.com/openai/openai-go/v3/option"
	openaiResponses "github.com/openai/openai-go/v3/responses"
)

func handlePost(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Message string `json:"message"`
	}
	if err := responses.JsonRequest(w, r, path, &req); err != nil {
		return
	}
	var client = openai.NewClient(
		option.WithAPIKey(os.Getenv("OPENAI_API")),
	)

	if req.Message == "" {
		responses.InvalidRequest(w, path)
		return
	}

	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	const systemPrompt = `
	You are TrainIQ, an AI fitness assistant.

	You help users with:
	- workout programming
	- exercise selection
	- exercise technique
	- fitness goals
	- recovery
	- general fitness nutrition

	Keep answers clear, practical, and concise.

	When recommending exercises, include sets and reps when appropriate.

	Do not diagnose medical conditions.
	If a question involves a potentially serious injury or medical condition,
	recommend consulting an appropriate healthcare professional.
	`

	resp, err := client.Responses.New(
		ctx,
		openaiResponses.ResponseNewParams{
			Model:        "gpt-5.4-mini",
			Instructions: openai.String(systemPrompt),
			Input: openaiResponses.ResponseNewParamsInputUnion{
				OfString: openai.String(req.Message),
			},
		},
	)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}

	responses.SuccussFetch(w, resp.OutputText(), path)
}
