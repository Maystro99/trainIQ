package responses

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
)

const RequestLimit = 32 * 1024

// Require exactly one JSON object, bounded before decoding or database work.
func StrictJsonRequest(w http.ResponseWriter, r *http.Request, path string, request any) error {
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/json" {
		err = errors.New("content type must be application/json")
		JsonResponse(w, path, err.Error(), http.StatusUnsupportedMediaType)
		return err
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, RequestLimit))
	if err == nil && (len(bytes.TrimSpace(body)) == 0 || bytes.TrimSpace(body)[0] != '{') {
		err = errors.New("expected a JSON object")
	}
	if err == nil {
		decoder := json.NewDecoder(bytes.NewReader(body))
		decoder.DisallowUnknownFields()
		err = decoder.Decode(request)
		if err == nil {
			err = decoder.Decode(new(any))
			if err == io.EOF {
				return nil
			}
			if err == nil {
				err = errors.New("expected one JSON value")
			}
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
