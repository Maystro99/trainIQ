package profile

import (
	"TrainIQ/pkg/responses"
	"net/http"
)

const path = "Profile"

func ProfileHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodPost:
		handlePost(w, r)
	default:
		responses.InvalidMethod(w, path)
	}
}
