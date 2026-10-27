package helpers

import (
	"TrainIQ/pkg/global"
	"context"
	_ "embed"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/openai/openai-go/v3"
	"github.com/openai/openai-go/v3/option"
	openaiResponses "github.com/openai/openai-go/v3/responses"
)

//go:embed kito_prompt.txt
var systemPrompt string

func chatInstructions(now time.Time, utcOffsetMinutes *int) string {
	location := time.UTC
	source := "UTC fallback; user's local timezone unavailable"
	if utcOffsetMinutes != nil {
		location = time.FixedZone("", *utcOffsetMinutes*60)
		source = "user's current device UTC offset"
	}
	local := now.In(location)
	return fmt.Sprintf("%s\nCurrent calendar context (server clock; %s): date=%s; weekday=%s; UTC offset=%s.",
		systemPrompt, source, local.Format("2006-01-02"), local.Weekday(), local.Format("-07:00"))
}

func CreateChatReply(ctx context.Context, key string, snapshot []byte, history []global.ChatMessage, message string, utcOffsetMinutes *int) (string, error) {
	client := openai.NewClient(option.WithAPIKey(key), option.WithMaxRetries(0))
	return generateChatReply(ctx, client, chatReplyParams(snapshot, history, message, chatInstructions(time.Now(), utcOffsetMinutes)))
}

func chatReplyParams(snapshot []byte, history []global.ChatMessage, message, instructions string) openaiResponses.ResponseNewParams {
	input := openaiResponses.ResponseInputParam{}
	// Only conversation roles are allowed, even if a caller supplies other roles.
	validHistory := make([]global.ChatMessage, 0, len(history))
	for _, entry := range history {
		if entry.Sender == "user" || entry.Sender == "assistant" {
			validHistory = append(validHistory, entry)
		}
	}
	if len(validHistory) > 20 {
		validHistory = validHistory[len(validHistory)-20:]
	}
	// Keep the most recent whole messages within a separate history budget.
	start, budget := len(validHistory), 0
	for start > 0 {
		size := len(validHistory[start-1].Message)
		if budget+size > 24000 {
			break
		}
		budget += size
		start--
	}
	for _, entry := range validHistory[start:] {
		input = append(input, openaiResponses.ResponseInputItemParamOfMessage(entry.Message, openaiResponses.EasyInputMessageRole(entry.Sender)))
	}
	// Fresh records follow old conversation so stale assistant claims are easier to correct.
	input = append(input, openaiResponses.ResponseInputItemParamOfMessage("Read-only fitness snapshot (JSON data):\n"+string(snapshot), openaiResponses.EasyInputMessageRoleUser))
	input = append(input, openaiResponses.ResponseInputItemParamOfMessage(message, openaiResponses.EasyInputMessageRoleUser))
	return openaiResponses.ResponseNewParams{
		Model:           "gpt-5.4-mini",
		Instructions:    openai.String(instructions),
		Store:           openai.Bool(false),
		MaxOutputTokens: openai.Int(1800),
		Input:           openaiResponses.ResponseNewParamsInputUnion{OfInputItemList: input},
	}
}

func generateChatReply(ctx context.Context, client openai.Client, params openaiResponses.ResponseNewParams) (string, error) {
	resp, err := client.Responses.New(ctx, params)
	if err != nil {
		return "", err
	}
	reply := strings.TrimSpace(resp.OutputText())
	if reply == "" || resp.Status != "completed" {
		return "", errors.New("AI did not complete a reply")
	}
	return reply, nil
}
