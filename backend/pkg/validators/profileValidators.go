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

// IsValidTrainingDays checks that the weekly training-day count matches the
// selected activity level.
func IsValidTrainingDays(activityLevel string, trainingDays int) bool {
	switch strings.ToLower(strings.TrimSpace(activityLevel)) {
	case "sedentary":
		return trainingDays == 0
	case "light":
		return trainingDays >= 1 && trainingDays <= 2
	case "moderate":
		return trainingDays >= 3 && trainingDays <= 5
	case "heavy":
		return trainingDays >= 6 && trainingDays <= 7
	case "athlete":
		return trainingDays == 7
	default:
		return false
	}
}
