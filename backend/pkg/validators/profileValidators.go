package validators

import "strings"

func IsValidAge(age int) bool {
	return age >= 13 && age <= 100
}

func ValidActivityLevel(value string) bool {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "sedentary", "light", "moderate", "heavy", "athlete":
		return true
	default:
		return false
	}
}
