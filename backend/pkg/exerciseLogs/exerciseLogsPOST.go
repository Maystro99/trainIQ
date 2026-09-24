package exerciseLogs

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"errors"
	"net/http"
)

/*
	{
		"workout_log_id":1,
		"exercise_id":1,
		"set_number":1,
		"reps":12,
		"weight":20 or 0 for bodyweight
	}
*/

func handlePost(w http.ResponseWriter, r *http.Request) {
	var request struct {
		WorkoutLogID int     `json:"workout_log_id"`
		ExerciseID   int     `json:"exercise_id"`
		SetNumber    int     `json:"set_number"`
		Reps         int     `json:"reps"`
		Weight       float64 `json:"weight"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	if request.WorkoutLogID <= 0 || request.ExerciseID <= 0 || !validators.PositiveInt32(request.SetNumber) || !validators.PositiveInt32(request.Reps) || !validators.Decimal(request.Weight, 0, 9999.99) {
		responses.InvalidRequest(w, path)
		return
	}
	session, _ := middleware.AuthMW(r)
	workout, err := queries.GetWorkoutLog(r.Context(), request.WorkoutLogID)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	if workout.UserID != session.UserID {
		responses.Forbidden(w, path)
		return
	}
	if _, err := queries.GetExercise(r.Context(), request.ExerciseID); err != nil {
		responses.DBError(w, err, path)
		return
	}
	entry := global.ExerciseLog{
		WorkoutLogID: request.WorkoutLogID,
		ExerciseID:   request.ExerciseID,
		SetNumber:    request.SetNumber,
		Reps:         request.Reps,
		Weight:       request.Weight,
	}
	if err := queries.AddExerciseLog(r.Context(), entry); err != nil {
		if errors.Is(err, queries.ErrExerciseSetConflict) {
			responses.JsonResponse(w, path, "Exercise set already exists with different values", http.StatusConflict)
			return
		}
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussOK(w, path)
}
