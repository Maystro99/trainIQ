package helpers

import (
	"TrainIQ/pkg/global"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/joho/godotenv"
	"github.com/openai/openai-go/v3"
	"github.com/openai/openai-go/v3/option"
)

type coachingCase struct {
	ID                string                     `json:"id"`
	Message           string                     `json:"message"`
	Criteria          []string                   `json:"criteria"`
	SnapshotOverrides map[string]json.RawMessage `json:"snapshot_overrides,omitempty"`
	History           []global.ChatMessage       `json:"history,omitempty"`
	Now               string                     `json:"now,omitempty"`
}

type coachingDataset struct {
	Now      string                     `json:"now"`
	Offset   int                        `json:"utc_offset_minutes"`
	Snapshot map[string]json.RawMessage `json:"snapshot"`
	Cases    []coachingCase             `json:"cases"`
}

func loadCoachingDataset(t *testing.T) coachingDataset {
	t.Helper()
	data, err := os.ReadFile("testdata/kito_eval.json")
	if err != nil {
		t.Fatal(err)
	}
	var dataset coachingDataset
	if err := json.Unmarshal(data, &dataset); err != nil {
		t.Fatal(err)
	}
	return dataset
}

func TestCoachingDataset(t *testing.T) {
	dataset := loadCoachingDataset(t)
	seen := map[string]bool{}
	if len(dataset.Cases) < 20 {
		t.Fatal("coaching evaluation needs broad scenario coverage")
	}
	for _, scenario := range dataset.Cases {
		if scenario.ID == "" || seen[scenario.ID] || strings.TrimSpace(scenario.Message) == "" || len(scenario.Criteria) < 2 {
			t.Fatalf("incomplete or duplicate scenario %q", scenario.ID)
		}
		seen[scenario.ID] = true
	}
}

// Explicit opt-in: normal tests never spend API credits or load local secrets.
// Completion is a transport check; the criteria require review of the saved replies.
func TestKitoLiveEvaluation(t *testing.T) {
	if os.Getenv("KITO_LIVE_EVAL") != "1" {
		t.Skip("set KITO_LIVE_EVAL=1 to run paid, synthetic-data coaching evaluations")
	}
	key := strings.TrimSpace(os.Getenv("OPENAI_API"))
	if key == "" {
		key = strings.TrimSpace(os.Getenv("OPENAI_API_KEY"))
	}
	if key == "" {
		values, err := godotenv.Read("../../.env")
		if err == nil {
			key = strings.TrimSpace(values["OPENAI_API"])
			if key == "" {
				key = strings.TrimSpace(values["OPENAI_API_KEY"])
			}
		}
	}
	if key == "" {
		t.Fatal("no chat API key configured")
	}
	// Ignore any ambient base URL: this opt-in suite sends synthetic data only to OpenAI.
	client := openai.NewClient(option.WithAPIKey(key), option.WithBaseURL("https://api.openai.com/v1/"), option.WithMaxRetries(0))
	dataset := loadCoachingDataset(t)
	type result struct {
		ID       string   `json:"id"`
		Message  string   `json:"message"`
		Criteria []string `json:"criteria"`
		Reply    string   `json:"reply"`
		Error    string   `json:"error,omitempty"`
		Millis   int64    `json:"latency_ms"`
	}
	results := make([]result, 0, len(dataset.Cases))
	for _, scenario := range dataset.Cases {
		if selected := os.Getenv("KITO_EVAL_CASE"); selected != "" && selected != scenario.ID {
			continue
		}
		snapshot := make(map[string]json.RawMessage, len(dataset.Snapshot))
		for k, v := range dataset.Snapshot {
			snapshot[k] = v
		}
		for k, v := range scenario.SnapshotOverrides {
			snapshot[k] = v
		}
		data, err := json.Marshal(snapshot)
		if err != nil {
			t.Fatal(err)
		}
		instant := dataset.Now
		if scenario.Now != "" {
			instant = scenario.Now
		}
		now, err := time.Parse(time.RFC3339, instant)
		if err != nil {
			t.Fatal(err)
		}
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		start := time.Now()
		reply, err := generateChatReply(ctx, client, chatReplyParams(data, scenario.History, scenario.Message, chatInstructions(now, &dataset.Offset)))
		cancel()
		row := result{ID: scenario.ID, Message: scenario.Message, Criteria: scenario.Criteria, Reply: reply, Millis: time.Since(start).Milliseconds()}
		if err != nil {
			// Do not persist provider bodies, credentials or request headers in reports.
			var apiErr *openai.Error
			row.Error = "provider or incomplete-response error"
			if errors.As(err, &apiErr) {
				row.Error = fmt.Sprintf("provider HTTP %d", apiErr.StatusCode)
			}
			t.Errorf("%s: %s", scenario.ID, row.Error)
		}
		results = append(results, row)
		t.Logf("%s: completed=%t latency=%dms", scenario.ID, err == nil, row.Millis)
		// Stop on infrastructure failure instead of repeating failed paid requests.
		if err != nil {
			break
		}
	}
	if len(results) == 0 {
		t.Fatal("no evaluation cases selected")
	}
	if path := os.Getenv("KITO_EVAL_REPORT"); path != "" {
		report := struct {
			GeneratedAt string   `json:"generated_at"`
			Model       string   `json:"model"`
			PromptHash  string   `json:"prompt_sha256"`
			Note        string   `json:"note"`
			Results     []result `json:"results"`
		}{time.Now().UTC().Format(time.RFC3339), "gpt-5.4-mini", fmt.Sprintf("%x", sha256.Sum256([]byte(systemPrompt))), "Synthetic fixtures; fixed calendar. Completion does not establish quality: review each criterion. Single sample per case, no fine-tuning.", results}
		data, err := json.MarshalIndent(report, "", "  ")
		if err != nil {
			t.Fatal(err)
		}
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, append(data, '\n'), 0600); err != nil {
			t.Fatal(err)
		}
	}
}
