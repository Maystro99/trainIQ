package plans

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"strconv"
	"strings"
)

func CreatePlan(profile global.Profile) error {
	totalCalories, err := helpers.Calories(profile)
	if err != nil {
		return err
	}
	if profile.Goal == "lose weight" {
		totalCalories -= 400
	} else {
		totalCalories += 400
	}
	bodyFat, err := strconv.Atoi(strings.Trim(profile.BodyFat, "%"))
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
