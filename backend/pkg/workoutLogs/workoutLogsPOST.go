package workoutLogs

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"net/http"
	"time"
)

/*
	{
		"workout_day_id":1,
		"duration_minutes":45,
		"note":"Completed"
	}
*/
func handlePost(w http.ResponseWriter, r *http.Request) {
	var request struct {
		WorkoutDayID    int    `json:"workout_day_id"`
		DurationMinutes int    `json:"duration_minutes"`
		Note            string `json:"note"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	if request.WorkoutDayID <= 0 || !validators.PositiveInt32(request.DurationMinutes) || len(request.Note) > 4000 {
		responses.InvalidRequest(w, path)
		return
	}
	session, _ := middleware.AuthMW(r)
	day, err := queries.GetWorkoutDay(r.Context(), request.WorkoutDayID)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	if day.UserID != session.UserID {
		responses.Forbidden(w, path)
		return
	}
	entry := global.WorkoutLog{
		UserID:          session.UserID,
		WorkoutDayID:    request.WorkoutDayID,
		CompletedDate:   time.Now().UTC().Format("2006-01-02"),
		DurationMinutes: request.DurationMinutes,
		Note:            request.Note,
	}
	if err := queries.AddWorkoutLog(r.Context(), entry); err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussOK(w, path)
}
