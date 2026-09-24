package workoutDayExercises

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
for all workout days exersies
{

}
for specific day exercises

	{
		"workout_day_id":1
	}

for specific exercise

	{
		"id":1
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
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
	session, _ := middleware.AuthMW(r)

	if request.ID != 0 {
		exercise, err := queries.GetWorkoutDayExercise(r.Context(), request.ID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		request.WorkoutDayID = exercise.WorkoutDayID
		day, err := queries.GetWorkoutDay(r.Context(), request.WorkoutDayID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if day.UserID != session.UserID {
			responses.Forbidden(w, path)
			return
		}
		responses.SuccussFetch(w, exercise, path)
		return
	}
	if request.WorkoutDayID != 0 {
		day, err := queries.GetWorkoutDay(r.Context(), request.WorkoutDayID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if day.UserID != session.UserID {
			responses.Forbidden(w, path)
			return
		}
	}
	exercises, err := queries.GetWorkoutDayExercises(r.Context(), session.UserID, request.WorkoutDayID)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, exercises, path)
}
