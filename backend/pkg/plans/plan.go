package plans

import (
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/responses"
	"net/http"
)

const path = "Plan"

func PlanHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case global.MethodQuery:
		handleQuery(w, r)
	default:
		responses.InvalidMethod(w, path, global.MethodQuery)
	}
}
