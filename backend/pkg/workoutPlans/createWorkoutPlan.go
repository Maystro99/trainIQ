package workoutPlans

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"context"
	"errors"
)

func CreateWorkoutPlan(profile global.Profile) error {
	workoutType := helpers.GetRecommendedSplitTypes(profile.TrainingDays)
	if workoutType == "" {
		return errors.New("Invalid Training Days")
	}
	return queries.AddWorkoutPlan(context.Background(), profile.UserID, profile.TrainingDays, workoutType, profile.Goal)
}
