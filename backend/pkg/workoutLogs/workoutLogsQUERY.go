package workoutLogs

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
for all logs

{

}

for one log

	{
		"id":1
	}

to filter

	{
		"workout_day_id":1
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
		responses.Page
		ID           int `json:"id"`
		WorkoutDayID int `json:"workout_day_id"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	if request.ID < 0 || request.WorkoutDayID < 0 || (request.ID != 0 && request.WorkoutDayID != 0) {
		responses.InvalidRequest(w, path)
		return
	}
	if request.ID < 0 {
		responses.InvalidRequest(w, path)
		return
	}
	if !request.Page.Validate(w, path) {
		return
	}
	session, _ := middleware.AuthMW(r)
	if request.ID != 0 {
		entry, err := queries.GetWorkoutLog(r.Context(), request.ID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if entry.UserID != session.UserID {
			responses.Forbidden(w, path)
			return
		}
		responses.SuccussFetch(w, entry, path)
		return
	}
	if request.WorkoutDayID != 0 {
		parent, err := queries.GetWorkoutDay(r.Context(), request.WorkoutDayID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if parent.UserID != session.UserID {
			responses.Forbidden(w, path)
			return
		}
	}
	entries, err := queries.GetWorkoutLogs(r.Context(), session.UserID, request.WorkoutDayID, request.Before, request.Limit)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, entries, path)
}
