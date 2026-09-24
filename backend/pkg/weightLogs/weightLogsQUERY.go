package weightlogs

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
)

/*
to get my weight logs

	{

	}

to get specific weight log

	{
		"id":1
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
		responses.Page
		ID int `json:"id"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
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
	userId := session.UserID
	if request.ID != 0 {
		weightLog, err := queries.GetWeightLog(r.Context(), request.ID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		if weightLog.UserID != userId {
			responses.Forbidden(w, path)
			return
		}
		responses.SuccussFetch(w, weightLog, path)
		return
	}
	weightLogs, err := queries.GetWeightLogs(r.Context(), userId, request.Before, request.Limit)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, weightLogs, path)
}
