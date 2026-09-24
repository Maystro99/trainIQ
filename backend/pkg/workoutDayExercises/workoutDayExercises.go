package workoutDayExercises

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/responses"
	"net/http"
)

const path = "WorkoutDayExercises"

func WorkoutDayExercisesHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case global.MethodQuery:
		handleQuery(w, r)
	default:
		responses.InvalidMethod(w, path, global.MethodQuery)
	}
}
