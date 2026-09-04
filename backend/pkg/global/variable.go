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

const (
	GoalWeightLoss = "weight_loss"
	GoalWeightGain = "weight_gain"
)

const (
	Cardio            = "cardio"
	SplitFullBody     = "full_body"
	SplitUpperLower   = "upper_lower"
	SplitPushPullLegs = "push_pull_legs"
	SplitPullPushLegs = "pull_push_legs"
	SplitBro          = "bro_split"
	SplitUpperPPL     = "upper_lower_ppl"
	SplitCustom       = "custom"
)
