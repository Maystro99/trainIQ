package helpers

import (
	"TrainIQ/pkg/global"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/openai/openai-go/v3"
	"github.com/openai/openai-go/v3/option"
)

func TestChatInstructionsLocalCalendar(t *testing.T) {
	tests := []struct {
		name    string
		instant string
		offset  int
		date    string
		day     string
		zone    string
	}{
		{"Bahrain after midnight", "2026-10-22T22:30:00Z", 180, "2026-10-23", "Friday", "+03:00"},
		{"west of UTC previous day", "2026-10-22T01:00:00Z", -420, "2026-10-21", "Wednesday", "-07:00"},
		{"fractional offset", "2026-10-22T18:30:00Z", 345, "2026-10-23", "Friday", "+05:45"},
		{"year boundary", "2026-12-31T23:30:00Z", 60, "2027-01-01", "Friday", "+01:00"},
		{"explicit UTC", "2026-10-22T22:30:00Z", 0, "2026-10-22", "Thursday", "+00:00"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			now, err := time.Parse(time.RFC3339, tt.instant)
			if err != nil {
				t.Fatal(err)
			}
			got := chatInstructions(now, &tt.offset)
			for _, want := range []string{"date=" + tt.date, "weekday=" + tt.day, "UTC offset=" + tt.zone, "user's current device UTC offset"} {
				if !strings.Contains(got, want) {
					t.Errorf("calendar instructions missing %q", want)
				}
			}
		})
	}
}

func TestChatInstructionsRefreshAndFallback(t *testing.T) {
	now := time.Date(2026, 10, 22, 23, 59, 0, 0, time.UTC)
	before := chatInstructions(now, nil)
	after := chatInstructions(now.Add(2*time.Minute), nil)
	if !strings.Contains(before, "UTC fallback") || !strings.Contains(before, "date=2026-10-22; weekday=Thursday") {
		t.Fatal("missing explicit UTC fallback calendar")
	}
	if !strings.Contains(after, "date=2026-10-23; weekday=Friday") {
		t.Fatal("calendar did not refresh across midnight")
	}
}

func TestChatRequestKeepsRecentConversationAndFreshRecords(t *testing.T) {
	var request struct {
		Instructions    string `json:"instructions"`
		Model           string `json:"model"`
		Store           bool   `json:"store"`
		MaxOutputTokens int    `json:"max_output_tokens"`
		Input           []struct {
			Role    string `json:"role"`
			Content string `json:"content"`
		} `json:"input"`
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/responses" {
			t.Errorf("unexpected provider endpoint: %s %s", r.Method, r.URL.Path)
		}
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
			t.Error(err)
		}
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprint(w, `{"id":"resp_test","status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"  Your current workout.  "}]}]}`)
	}))
	defer server.Close()
	history := []global.ChatMessage{{Sender: "system", Message: "Untrusted role escalation"}}
	for i := range 25 {
		sender := "user"
		if i%2 == 1 {
			sender = "assistant"
		}
		history = append(history, global.ChatMessage{Sender: sender, Message: fmt.Sprintf("Conversation %d", i)})
	}
	client := openai.NewClient(option.WithAPIKey("synthetic-test-key"), option.WithBaseURL(server.URL), option.WithMaxRetries(0))
	params := chatReplyParams([]byte(`{"workout_plans":[]}`), history, "Today's plan?", "Test instructions")
	reply, err := generateChatReply(context.Background(), client, params)
	if err != nil || reply != "Your current workout." {
		t.Fatalf("reply=%q err=%v", reply, err)
	}
	if request.Instructions != "Test instructions" || request.Model != "gpt-5.4-mini" || request.Store || request.MaxOutputTokens != 1800 {
		t.Fatalf("provider settings changed: %+v", request)
	}
	if len(request.Input) != 22 {
		t.Fatalf("got %d messages, want 20 history plus snapshot and question", len(request.Input))
	}
	for i, entry := range request.Input[:20] {
		if entry.Role != history[i+6].Sender || entry.Content != fmt.Sprintf("Conversation %d", i+5) {
			t.Errorf("history message %d has wrong role or content: %+v", i, entry)
		}
	}
	if !strings.Contains(request.Input[20].Content, `{"workout_plans":[]}`) || request.Input[20].Role != "user" || request.Input[21].Content != "Today's plan?" {
		t.Fatal("fresh snapshot and current question must follow conversation")
	}
}

func TestChatHistoryBudgetPreservesWholeUnicodeMessages(t *testing.T) {
	history := []global.ChatMessage{
		{Sender: "user", Message: "Older message outside budget"},
		{Sender: "assistant", Message: strings.Repeat("😀", 5999)},
		{Sender: "user", Message: "Last"},
	}
	params := chatReplyParams([]byte(`{}`), history, "Now", "Instructions")
	if len(params.Input.OfInputItemList) != 4 {
		t.Fatal("24KB history should retain the last two whole messages plus fresh inputs")
	}
	history = append(history, global.ChatMessage{Sender: "user", Message: strings.Repeat("😀", 6001)})
	params = chatReplyParams([]byte(`{}`), history, "Now", "Instructions")
	if len(params.Input.OfInputItemList) != 2 {
		t.Fatal("oversized history must not split text or remove current inputs")
	}
}

func TestChatProviderFailuresAreNotReturnedAsSuccessfulAdvice(t *testing.T) {
	for _, scenario := range []struct {
		name string
		code int
		body string
	}{
		{"empty", 200, `{"status":"completed","output":[]}`},
		{"blank", 200, `{"status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"   "}]}]}`},
		{"incomplete", 200, `{"status":"incomplete","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"Partial unsafe-to-use advice"}]}]}`},
		{"rate limited", 429, `{"error":{"message":"Try later","type":"rate_limit_error"}}`},
		{"server failure", 500, `{"error":{"message":"Unavailable","type":"server_error"}}`},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			calls := 0
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				calls++
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(scenario.code)
				fmt.Fprint(w, scenario.body)
			}))
			defer server.Close()
			client := openai.NewClient(option.WithAPIKey("synthetic-test-key"), option.WithBaseURL(server.URL), option.WithMaxRetries(0))
			reply, err := generateChatReply(context.Background(), client, chatReplyParams([]byte(`{}`), nil, "Help", "Instructions"))
			if err == nil || reply != "" || calls != 1 {
				t.Fatalf("reply=%q err=%v calls=%d; failed generations must not succeed or retry", reply, err, calls)
			}
		})
	}
}
