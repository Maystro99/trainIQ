package exercises

import (
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/responses"
	"net/http"
	"strings"
)

/*
for specific exercise

	{
		"id":1
	}

for muscle group exercises

	{
		"muscle_group":""
		"place":"gym"   (optional: "gym" or "home")
		"lastId":10
		"steps":2
	}
*/
func handleQuery(w http.ResponseWriter, r *http.Request) {
	var request struct {
		ID          int    `json:"id"`
		MuscleGroup string `json:"muscle_group"`
		Place       string `json:"place"`
		LastID      int    `json:"lastId"`
		Steps       int    `json:"steps"`
	}
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	// for specific exercise
	if request.ID != 0 {
		if request.ID < 0 {
			responses.InvalidRequest(w, path)
			return
		}
		exercise, err := queries.GetExercise(r.Context(), request.ID)
		if err != nil {
			responses.DBError(w, err, path)
			return
		}
		responses.SuccussFetch(w, exercise, path)
		return
	}
	request.MuscleGroup = strings.TrimSpace(request.MuscleGroup)
	request.Place = strings.ToLower(strings.TrimSpace(request.Place))
	if request.Steps == 0 {
		request.Steps = 50
	}
	if request.MuscleGroup == "" || (request.Place != "" && request.Place != "gym" && request.Place != "home") || len(request.MuscleGroup) > 50 || request.LastID < 0 || request.Steps < 1 || request.Steps > 100 {
		responses.InvalidRequest(w, path)
		return
	}
	// for muscle group exercises
	exercises, err := queries.GetExercises(r.Context(), request.MuscleGroup, request.Place, request.LastID, request.Steps)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussFetch(w, exercises, path)
}
