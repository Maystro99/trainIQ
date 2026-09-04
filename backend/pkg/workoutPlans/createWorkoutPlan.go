package workoutPlans

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"errors"
)

func CreateWorkoutPlan(profile global.Profile) error {
	workoutType := helpers.GetRecommendedSplitTypes(profile.TrainingDays)
	if workoutType == "" {
		return errors.New("Invalid Training Days")
	}
	return queries.AddWorkoutPlans(profile.UserID, profile.TrainingDays, workoutType, profile.Goal, profile.ExperienceLevel)
}
