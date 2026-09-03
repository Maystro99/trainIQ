package helpers

import "TrainIQ/pkg/global"

func CalculateMacros(cleanWeight, totalCalories int) global.Macros {
	protien := CalculateProtein(cleanWeight)
	fat := CalculateFat(cleanWeight)
	protienCalories := protien * 4
	fatCalories := fat * 9
	FatAndProtien := protienCalories + fatCalories
	reminderCalories := totalCalories - FatAndProtien
	carb := CalculateCarb(reminderCalories)
	return global.Macros{Protien: protien, Fat: fat, Carb: carb}
}

// 1g = 4calories
func CalculateProtein(cleanWeight int) int {
	return 2 * cleanWeight
}

// 1g = 4calories
func CalculateCarb(calories int) int {
	return calories / 4
}

// 1g = 9calories
func CalculateFat(cleanWeight int) int {
	return int(0.88 * float64(cleanWeight))
}
