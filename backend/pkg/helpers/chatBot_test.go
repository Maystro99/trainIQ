package helpers

import (
	"strings"
	"testing"
	"time"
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
