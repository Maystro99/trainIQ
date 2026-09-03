package profile

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/plans"
	"TrainIQ/pkg/responses"
	"net/http"
	"strings"
)

func handlePost(w http.ResponseWriter, r *http.Request) {
	var request global.Profile
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		responses.InvalidRequest(w, path)
		return
	}
	if request.Age <= 0 ||
		strings.TrimSpace(request.Gender) == "" ||
		request.Height <= 0 ||
		request.Weight <= 0 ||
		strings.TrimSpace(request.BodyFat) == "" ||
		request.TargetWeight <= 0 ||
		request.BodyFat == "" ||
		(strings.TrimSpace(request.Goal) != "lose weight" && strings.TrimSpace(request.Goal) != "more weight") ||
		strings.TrimSpace(request.ActivityLevel) == "" ||
		request.TrainingDays <= 0 ||
		strings.TrimSpace(request.ExperienceLevel) == "" {
		responses.InvalidRequest(w, path)
		return
	}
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
	responses.SuccussCreated(w, path)

}
