package helpers

import (
	"TrainIQ/pkg/global"
	"strconv"
	"strings"
)

func Calories(profile global.Profile) (int, error) {
	bodyFat, err := strconv.Atoi(strings.Trim(profile.BodyFat, "%"))
	if err != nil {
		return -1, err
	}
	bmr := BMR(profile.Weight, profile.Height, bodyFat, profile.Age, profile.Gender)
	tdee := TDEE(bmr, profile.ActivityLevel)

	return int(tdee), nil
}
