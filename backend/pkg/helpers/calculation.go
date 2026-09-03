package helpers

func BMR(weightKg, heightCm, bodyFat, age int, gender string) float64 {
	if bodyFat == 0 {
		if gender == "female" {
			return (10 * float64(weightKg)) + (6.25 * float64(heightCm)) - (5 * float64(age)) - 161
		}
		return (10 * float64(weightKg)) + (6.25 * float64(heightCm)) - (5 * float64(age)) + 5
	}
	lbm := weightKg * (1 - (bodyFat / 100))
	return 370 + (21.6 * float64(lbm))

}

func TDEE(bmr float64, activityLevel string) float64 {
	var activityMultiplier float64
	switch activityLevel {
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
	}
	return bmr * activityMultiplier
}

func CleanWeight(weightKg, bodyfat int) int {
	return weightKg - bodyfat
}
