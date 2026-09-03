package global

import (
	"time"
)

type VerifyRequest struct {
	Email string `json:"email"`
	Token string `json:"token"`
}

type ResendCodeRequest struct {
	Email string `json:"email"`
}

type PendingUser struct {
	Username string
	Email    string
	Password string
	Token    string
	Expires  time.Time
}

type Profile struct {
	ID              int
	UserID          int
	Age             int    `json:"age"`
	Gender          string `json:"gender"`
	Height          int    `json:"height"`
	Weight          int    `json:"weight"`
	BodyFat         string `json:"body_fat"`
	TargetWeight    int    `json:"target_weight"`
	Goal            string `json:"goal"`
	ActivityLevel   string `json:"activity_level"`
	TrainingDays    int    `json:"training_days"`
	ExperienceLevel string `json:"experience_level"`
	TimeStamp       string
	Updated         string
}

type SessionToken struct {
	UserID    int    `json:"userId"`
	Token     string `json:"token"`
	Browser   string `json:"browser"`
	TimeStamp string `json:"timestamp"`
}

type User struct {
	ID       int    `json:"userId"`
	Username string `json:"username"`
}

type Macros struct {
	Protien int
	Carb    int
	Fat     int
}
