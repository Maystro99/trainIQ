package helpers

import (
	"TrainIQ/pkg/global"
	"fmt"
	"math"
	"strconv"
	"strings"
)

func ParseBodyFat(value string) (float64, error) {
	value = strings.TrimSpace(value)
	value = strings.TrimSpace(strings.TrimSuffix(value, "%"))
	bodyFat, err := strconv.ParseFloat(value, 64)
	if err != nil {
		return 0, fmt.Errorf("invalid body fat percentage: %w", err)
	}
	if math.IsNaN(bodyFat) || math.IsInf(bodyFat, 0) || bodyFat < 0 || bodyFat >= 100 {
		return 0, fmt.Errorf("body fat percentage must be between 0 and 100")
	}
	return bodyFat, nil
}

func Calories(profile global.Profile) (int, error) {
	bodyFat, err := ParseBodyFat(profile.BodyFat)
	if err != nil {
		return 0, err
	}
	gender := strings.ToLower(strings.TrimSpace(profile.Gender))
	if gender != "male" && gender != "female" {
		return 0, fmt.Errorf("invalid gender %q", profile.Gender)
	}
	bmr := BMR(profile.Weight, profile.Height, bodyFat, profile.Age, profile.Gender)
	tdee, err := TDEE(bmr, profile.ActivityLevel)
	if err != nil {
		return 0, err
	}

	return int(tdee), nil
}
