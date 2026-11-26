package profile

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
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
	// The username lives on the users table; a failed lookup must not hide the profile.
	username, _ := queries.GetUsername(r.Context(), userId)
	responses.SuccussFetch(w, struct {
		global.Profile
		Username string `json:"username"`
	}{profile, username}, path)

}
