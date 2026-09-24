package weightlogs

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"net/http"
	"strings"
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
	request.Note = strings.TrimSpace(request.Note)
	if !validators.Decimal(request.Weight, 0.01, 999.99) || request.Note == "" || len(request.Note) > 4000 {
		responses.InvalidRequest(w, path)
		return
	}
	session, _ := middleware.AuthMW(r)
	userId := session.UserID
	date := time.Now().UTC().Format("2006-01-02")
	if err := queries.AddWeightLog(r.Context(), userId, request.Weight, date, request.Note); err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussOK(w, path)
}
