package profile

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
to get my profile information
{

}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	profile, err := queries.GetProfile(r.Context(), userId)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, profile, path)

}
