package exercises

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/responses"
	"net/http"
)

const path = "Exercises"

func ExercisesHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case global.MethodQuery:
		handleQuery(w, r)
	default:
		responses.InvalidMethod(w, path, global.MethodQuery)
	}
}
