package helpers

import (
	"TrainIQ/pkg/global"
	"fmt"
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

// WeeklyFocus generates a Monday-to-Sunday schedule for the given workout split.
func WeeklyFocus(split string, trainingDays int) ([7]string, error) {
	schedule := [7]string{"rest", "rest", "rest", "rest", "rest", "rest", "rest"}
	if trainingDays < 0 || trainingDays > 7 {
		return schedule, fmt.Errorf("training days must be between 0 and 7")
	}
	var cycle []string
	switch split {
	case global.Cardio:
		cycle = []string{"cardio"}
	case global.SplitFullBody:
		cycle = []string{"full_body"}
	case global.SplitUpperLower:
		cycle = []string{"upper", "lower"}
	case global.SplitUpperPPL:
		cycle = []string{"upper", "lower", "push", "pull", "legs"}
	case global.SplitPushPullLegs:
		cycle = []string{"push", "pull", "legs"}
	case global.SplitPullPushLegs:
		cycle = []string{"pull", "push", "legs"}
	case global.SplitBro:
		cycle = []string{"chest", "back", "shoulders", "legs", "biceps", "triceps", "core"}
	default:
		return schedule, fmt.Errorf("unsupported workout split %q", split)
	}
	// Spread training sessions across the week, starting on Monday.
	// Zero training days produces an all-rest schedule.
	for session := 0; session < trainingDays; session++ {
		schedule[session*7/trainingDays] = cycle[session%len(cycle)]
	}
	return schedule, nil
}
