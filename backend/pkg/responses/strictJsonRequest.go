package responses

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
)

// StrictJsonRequest is used when an endpoint accepts only its declared fields
// and one JSON value. Other endpoints retain their existing JsonRequest behavior.
func StrictJsonRequest(w http.ResponseWriter, r *http.Request, path string, request any) error {
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	err := decoder.Decode(request)
	if err == nil {
		err = decoder.Decode(new(any))
		if err == io.EOF {
			return nil
		}
		if err == nil {
			err = errors.New("expected one JSON value")
		}
	}
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		JsonResponse(w, path, "Request body is too large", http.StatusRequestEntityTooLarge)
	} else {
		JsonResponse(w, path, "Invalid JSON", http.StatusBadRequest)
	}
	return err
}
