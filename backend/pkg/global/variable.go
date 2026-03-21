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

const (
	PostReaction    = "Post"
	CommentReaction = "Comment"
)

// notification types
const (
	GroupRequest      = "request"
	GroupInvite       = "invite"
	FollowRequest     = "follow_request"
	EventNotification = "event"
)

// Privacy Levels
const (
	Private = 1
	Public  = 0
)

const (
	OwnerRole     = "owner"
	AdminRole     = "admin"
	ModeratorRole = "moderator"
	UserRole      = "user"
)
