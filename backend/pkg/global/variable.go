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

const (
	MuscleGroupQuadriceps   = "Quadriceps"
	MuscleGroupHamstrings   = "Hamstrings"
	MuscleGroupGlutes       = "Glutes"
	MuscleGroupHipAbductors = "Hip Abductors"
	MuscleGroupHipAdductors = "Hip Adductors"
	MuscleGroupCalves       = "Calves"
	MuscleGroupLowerBack    = "Lower Back"
	MuscleGroupChest        = "Chest"
	MuscleGroupBackAndLats  = "Back and Lats"
	MuscleGroupShoulders    = "Shoulders"
	MuscleGroupBiceps       = "Biceps"
	MuscleGroupTriceps      = "Triceps"
	MuscleGroupForearms     = "Forearms"
	MuscleGroupCore         = "Core"
	MuscleGroupFullBody     = "Full Body"
)

const (
	ChatMessageLimit = 2000
	ChatHourlyLimit  = 30
	ChatRequestLimit = 32 * 1024
)
