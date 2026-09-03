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
	case "sedentary": //no days
		activityMultiplier = 1.2
	case "light": // 1 - 2 days
		activityMultiplier = 1.375
	case "moderate": // 3 - 5 days
		activityMultiplier = 1.55
	case "heavy": // 6 -7 dyas
		activityMultiplier = 1.725
	case "athlete": // 2x per days
		activityMultiplier = 1.9
	default:
		return 0, fmt.Errorf("invalid activity level %q", activityLevel)
	}
	return bmr * activityMultiplier, nil
}

func CleanWeight(weightKg int, bodyFat float64) float64 {
	return float64(weightKg) * (1 - bodyFat/100)
}
