package helpers

import (
	"TrainIQ/pkg/global"
	"math"
)

func CalculateMacros(cleanWeight float64, totalCalories int) global.Macros {
	protien := CalculateProtein(cleanWeight)
	fat := CalculateFat(cleanWeight)
	protienCalories := protien * 4
	fatCalories := fat * 9
	FatAndProtien := protienCalories + fatCalories
	reminderCalories := max(totalCalories-FatAndProtien, 0)
	carb := CalculateCarb(reminderCalories)
	return global.Macros{Protien: protien, Fat: fat, Carb: carb}
}

// 1g = 4calories
func CalculateProtein(cleanWeight float64) int {
	return int(math.Round(2 * cleanWeight))
}

// 1g = 4calories
func CalculateCarb(calories int) int {
	return calories / 4
}

// 1g = 9calories
func CalculateFat(cleanWeight float64) int {
	return int(math.Round(0.88 * cleanWeight))
}
