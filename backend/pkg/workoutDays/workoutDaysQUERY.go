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
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	workoutDays, err := queries.GetWorkoutDays(userId)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, workoutDays, path)
}
