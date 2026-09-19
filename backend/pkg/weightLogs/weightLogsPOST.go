package weightlogs

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"net/http"
	"time"
)

/*
	{
		"weight":110
		"note":"anything"
	}
*/
func handlePost(w http.ResponseWriter, r *http.Request) {
	var request struct {
		Weight float64 `json:"weight"`
		Note   string  `json:"note"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	if request.Weight <= 0 || request.Note == "" {
		responses.InvalidRequest(w, path)
		return
	}
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	date := time.Now().Format("2006-01-02")
	if err := queries.AddWeightLog(userId, request.Weight, date, request.Note); err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussOK(w, path)
}
