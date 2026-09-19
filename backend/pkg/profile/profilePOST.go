package profile

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/plans"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"TrainIQ/pkg/workoutDayExercises"
	"TrainIQ/pkg/workoutDays"
	"TrainIQ/pkg/workoutPlans"
	"net/http"
	"strings"
)

func handlePost(w http.ResponseWriter, r *http.Request) {
	var request global.Profile
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		responses.InvalidRequest(w, path)
		return
	}
	request.Place = strings.ToLower(strings.TrimSpace(request.Place))
	if request.Place != "gym" && request.Place != "home" {
		responses.InvalidRequest(w, path)
		return
	}
	if !validators.IsValidAge(request.Age) ||
		(strings.ToLower(strings.TrimSpace(request.Gender)) != "male" && strings.ToLower(strings.TrimSpace(request.Gender)) != "female") ||
		request.Height <= 0 ||
		request.Weight <= 0 ||
		request.TargetWeight <= 0 ||
		(strings.ToLower(strings.TrimSpace(request.Goal)) != global.GoalWeightLoss && strings.ToLower(strings.TrimSpace(request.Goal)) != global.GoalWeightGain) ||
		!validators.IsValidTrainingDays(request.ActivityLevel, request.TrainingDays) ||
		strings.TrimSpace(request.ExperienceLevel) == "" {
		responses.InvalidRequest(w, path)
		return
	}
	if _, err := helpers.ParseBodyFat(request.BodyFat); err != nil {
		responses.InvalidRequest(w, path)
		return
	}
	request.Gender = strings.ToLower(strings.TrimSpace(request.Gender))
	request.Goal = strings.ToLower(strings.TrimSpace(request.Goal))
	request.ActivityLevel = strings.ToLower(strings.TrimSpace(request.ActivityLevel))
	session, _ := middleware.AuthMW(r)
	request.UserID = session.UserID
	if err := queries.AddProfile(request); err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err := plans.CreatePlan(request); err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err := workoutPlans.CreateWorkoutPlan(request); err != nil {
		responses.DBError(w, err, path)
		return
	}
	workoutPlanID, err := queries.GetWorkoutPlanID(request.UserID)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err := workoutDays.CreateWorkoutDays(workoutPlanID); err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err := workoutDayExercises.CreateWorkoutDayExercises(workoutPlanID, request.Place); err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussCreated(w, path)
}
