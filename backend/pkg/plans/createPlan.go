package plans

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"fmt"
	"strings"
)

func CreatePlan(profile global.Profile) error {
	totalCalories, err := helpers.Calories(profile)
	if err != nil {
		return err
	}
	switch strings.ToLower(strings.TrimSpace(profile.Goal)) {
	case global.GoalWeightLoss:
		totalCalories -= 400
	case global.GoalWeightGain:
		totalCalories += 400
	default:
		return fmt.Errorf("invalid goal %q", profile.Goal)
	}
	if totalCalories <= 0 {
		return fmt.Errorf("calculated calorie target must be positive")
	}
	bodyFat, err := helpers.ParseBodyFat(profile.BodyFat)
	if err != nil {
		return err
	}
	cleanWeight := helpers.CleanWeight(profile.Weight, bodyFat)
	macros := helpers.CalculateMacros(cleanWeight, totalCalories)
	protien := macros.Protien
	carb := macros.Carb
	fat := macros.Fat
	return queries.AddPlan(profile.UserID, totalCalories, protien, carb, fat)
}
