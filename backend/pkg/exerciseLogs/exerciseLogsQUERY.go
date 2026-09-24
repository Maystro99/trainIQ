package exerciseLogs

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
		"workout_log_id":1
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
		responses.Page
		ID           int `json:"id"`
		WorkoutLogID int `json:"workout_log_id"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	if request.ID < 0 || request.WorkoutLogID < 0 || (request.ID != 0 && request.WorkoutLogID != 0) {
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
		entry, err := queries.GetExerciseLog(r.Context(), request.ID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		parent, err := queries.GetWorkoutLog(r.Context(), entry.WorkoutLogID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if parent.UserID != session.UserID {
			responses.Forbidden(w, path)
			return
		}
		responses.SuccussFetch(w, entry, path)
		return
	}
	if request.WorkoutLogID != 0 {
		parent, err := queries.GetWorkoutLog(r.Context(), request.WorkoutLogID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if parent.UserID != session.UserID {
			responses.Forbidden(w, path)
			return
		}
	}
	entries, err := queries.GetExerciseLogs(r.Context(), session.UserID, request.WorkoutLogID, request.Before, request.Limit)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, entries, path)
}
