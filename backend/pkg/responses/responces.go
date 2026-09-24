package responses

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	mysql "github.com/go-sql-driver/mysql"
	"log"
	"net"
	"net/http"
	"strings"
)

func JsonResponse(w http.ResponseWriter, path string, message string, code int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(map[string]string{
		path: message,
	})
}

func JsonRequest(w http.ResponseWriter, r *http.Request, path string, req any) error {
	return StrictJsonRequest(w, r, path, req)
}

func InvalidRequest(w http.ResponseWriter, path string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusBadRequest)
	json.NewEncoder(w).Encode(map[string]string{
		path: "Invalid Request Input",
	})
}

func InvalidMethod(w http.ResponseWriter, path string, methods ...string) {
	w.Header().Set("Allow", strings.Join(append(methods, http.MethodOptions), ", "))
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusMethodNotAllowed)
	json.NewEncoder(w).Encode(map[string]string{
		path: "Method Not Allowed",
	})
}

func InternalError(w http.ResponseWriter, err error, path string) {
	log.Println(path, "-", err)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusInternalServerError)
	json.NewEncoder(w).Encode(map[string]string{
		path: "Internal Server Error",
	})
}

func DBError(w http.ResponseWriter, err error, path string) {
	log.Println(path, "-", err)
	w.Header().Set("Content-Type", "application/json")
	code := http.StatusInternalServerError
	message := "DB error has occurred"
	if errors.Is(err, sql.ErrNoRows) {
		code = http.StatusNotFound
		message = "Couldn't Find The Resource"
	}
	var mysqlErr *mysql.MySQLError
	var netErr net.Error
	switch {
	case errors.As(err, &mysqlErr):
		switch mysqlErr.Number {
		case 1062:
			code, message = http.StatusConflict, "Resource already exists"
		case 1264, 1406, 1366, 1452:
			code, message = http.StatusBadRequest, "Invalid Request Input"
		case 1205, 1213, 1040, 2006, 2013:
			code, message = http.StatusServiceUnavailable, "Service temporarily unavailable"
		}
	case errors.As(err, &netErr), errors.Is(err, driver.ErrBadConn), errors.Is(err, context.DeadlineExceeded), errors.Is(err, context.Canceled):
		code, message = http.StatusServiceUnavailable, "Service temporarily unavailable"
	}
	if code == http.StatusServiceUnavailable {
		w.Header().Set("Retry-After", "5")
	}
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(map[string]string{
		path: message,
	})
}

func SuccussFetch(w http.ResponseWriter, result any, path string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]any{
		path: result,
	})
}

func SuccussCreated(w http.ResponseWriter, path string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{
		path: "Created Successfully",
	})
}

func SuccussOK(w http.ResponseWriter, path string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{
		path: "Operation Completed Successfully",
	})
}

func Forbidden(w http.ResponseWriter, path string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusForbidden)
	json.NewEncoder(w).Encode(map[string]string{
		path: "Forbidden Operation",
	})
}
