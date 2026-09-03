package global

import (
	"database/sql"
	"sync"
)

var DB *sql.DB

var (
	PendingUsers = make(map[string]PendingUser)
	Mu           sync.Mutex
)

const (
	Login    = "Login"
	Register = "Register"
	Logout   = "Logout"
	Verify   = "Verify"
	Resend   = "Resend"
)
const MethodQuery = "QUERY"
