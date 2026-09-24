package workoutDays

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
to return the user workout days
{

}
to return specific workout day

	{
		"id":1
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
		ID int `json:"id"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	if request.ID < 0 {
		responses.InvalidRequest(w, path)
		return
	}
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	if request.ID != 0 {
		workoutDay, err := queries.GetWorkoutDay(r.Context(), request.ID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if workoutDay.UserID != userId {
			responses.Forbidden(w, path)
			return
		}
		responses.SuccussFetch(w, workoutDay, path)
		return
	}
	workoutDays, err := queries.GetWorkoutDays(r.Context(), userId)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, workoutDays, path)
}
