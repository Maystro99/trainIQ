package validators

import (
	"TrainIQ/pkg/global"
	"strings"
	"unicode"
	"unicode/utf8"
)

func IsValidChatMessage(message string) bool {
	message = strings.TrimSpace(message)
	if !utf8.ValidString(message) || utf8.RuneCountInString(message) > global.ChatMessageLimit {
		return false
	}
	visible := false
	for _, ch := range message {
		if unicode.IsControl(ch) && ch != '\n' && ch != '\r' && ch != '\t' {
			return false
		}
		if !unicode.IsSpace(ch) && !unicode.Is(unicode.Cf, ch) {
			visible = true
		}
	}
	return visible
}

func IsValidChatHistory(limit int, before int64) bool {
	return limit >= 1 && limit <= 100 && before >= 0
}

func IsValidChatUTCOffset(minutes *int) bool {
	return minutes == nil || (*minutes >= -720 && *minutes <= 840)
}
