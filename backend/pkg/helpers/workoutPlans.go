package helpers

import (
	"TrainIQ/pkg/global"
	"math/rand"
)

func GetRecommendedSplitTypes(days int) string {
	switch days {
	case 0:
		return global.Cardio
	case 1, 2, 3:
		return global.SplitFullBody
	case 4:
		return global.SplitUpperLower
	case 5:
		return global.SplitUpperPPL
	case 6:
		values := []string{global.SplitPushPullLegs, global.SplitPullPushLegs}
		return values[rand.Intn(len(values))]
	case 7:
		return global.SplitBro
	}
	return ""
}
