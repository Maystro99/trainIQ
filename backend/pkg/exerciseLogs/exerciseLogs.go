package exerciseLogs

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/responses"
	"net/http"
)

const path = "ExerciseLogs"

func ExerciseLogsHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		handlePost(w, r)
	case global.MethodQuery:
		handleQuery(w, r)
	default:
		responses.InvalidMethod(w, path, http.MethodPost, global.MethodQuery)
	}
}
