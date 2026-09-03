package helpers

import (
	"fmt"
	"strings"
)

func BMR(weightKg, heightCm int, bodyFat float64, age int, gender string) float64 {
	if bodyFat == 0 {
		if strings.EqualFold(strings.TrimSpace(gender), "female") {
			return (10 * float64(weightKg)) + (6.25 * float64(heightCm)) - (5 * float64(age)) - 161
		}
		return (10 * float64(weightKg)) + (6.25 * float64(heightCm)) - (5 * float64(age)) + 5
	}
	lbm := CleanWeight(weightKg, bodyFat)
	return 370 + (21.6 * lbm)

}

func TDEE(bmr float64, activityLevel string) (float64, error) {
	var activityMultiplier float64
	switch strings.ToLower(strings.TrimSpace(activityLevel)) {
	case "sedentary":
		activityMultiplier = 1.2
	case "light":
		activityMultiplier = 1.375
	case "moderate":
		activityMultiplier = 1.55
	case "heavy":
		activityMultiplier = 1.725
	case "athlete":
		activityMultiplier = 1.9
	default:
		return 0, fmt.Errorf("invalid activity level %q", activityLevel)
	}
	return bmr * activityMultiplier, nil
}

func CleanWeight(weightKg int, bodyFat float64) float64 {
	return float64(weightKg) * (1 - bodyFat/100)
}
