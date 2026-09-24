package plans

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
to get my plan
{

}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	plan, err := queries.GetPlan(r.Context(), userId)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, plan, path)
}
