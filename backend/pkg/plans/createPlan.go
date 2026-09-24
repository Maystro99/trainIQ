package plans

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"context"
	"database/sql"
	"fmt"
	"strings"
)

func Nutrition(profile global.Profile) (int, global.Macros, error) {
	totalCalories, err := helpers.Calories(profile)
	if err != nil {
		return 0, global.Macros{}, err
	}
	switch strings.ToLower(strings.TrimSpace(profile.Goal)) {
	case global.GoalWeightLoss:
		totalCalories -= 400
	case global.GoalWeightGain:
		totalCalories += 400
	default:
		return 0, global.Macros{}, fmt.Errorf("invalid goal %q", profile.Goal)
	}
	if totalCalories <= 0 {
		return 0, global.Macros{}, fmt.Errorf("calculated calorie target must be positive")
	}
	bodyFat, err := helpers.ParseBodyFat(profile.BodyFat)
	if err != nil {
		return 0, global.Macros{}, err
	}
	cleanWeight := helpers.CleanWeight(profile.Weight, bodyFat)
	macros := helpers.CalculateMacros(cleanWeight, totalCalories)
	if totalCalories > 2147483647 || macros.Protien < 0 || macros.Protien > 9999 || macros.Carb < 0 || macros.Carb > 9999 || macros.Fat < 0 || macros.Fat > 9999 {
		return 0, global.Macros{}, fmt.Errorf("calculated nutrition target is out of range")
	}
	if macros.Protien*4+macros.Carb*4+macros.Fat*9 > totalCalories {
		return 0, global.Macros{}, fmt.Errorf("calorie target cannot accommodate the calculated macros")
	}
	return totalCalories, macros, nil
}

func CreatePlanTx(ctx context.Context, tx *sql.Tx, profile global.Profile) error {
	calories, macros, err := Nutrition(profile)
	if err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, "INSERT INTO plans (user_id,daily_calories,protein_g,carbs_g,fats_g) VALUES (?,?,?,?,?)", profile.UserID, calories, macros.Protien, macros.Carb, macros.Fat)
	return err
}
