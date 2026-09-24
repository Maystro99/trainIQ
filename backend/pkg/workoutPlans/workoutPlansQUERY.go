package workoutPlans

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
to get my workout plan
{

}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	workoutPlan, err := queries.GetWorkoutPlan(r.Context(), userId)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, workoutPlan, path)
}
