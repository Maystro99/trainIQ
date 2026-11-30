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
	Username     string
	Email        string
	PasswordHash []byte
	Attempts     int
	Busy         bool
	LastSent     time.Time
	Token        string
	Expires      time.Time
}

type Profile struct {
	ID            int
	UserID        int
	Age           int     `json:"age"`
	Gender        string  `json:"gender"`
	Height        float64 `json:"height"`
	Weight        float64 `json:"weight"`
	BodyFat       string  `json:"body_fat"`
	TargetWeight  float64 `json:"target_weight"`
	Goal          string  `json:"goal"`
	ActivityLevel string  `json:"activity_level"`
	TrainingDays  int     `json:"training_days"`
	Place         string  `json:"place"`
	TimeStamp     string
	Updated       string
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

type Plan struct {
	ID            int
	UserID        int
	DailyCalories int
	Protien       float64
	Carb          float64
	Fat           float64
	Status        string
	TimeStamp     string
	Updated       string
}

type WorkouPlan struct {
	ID        int
	UserID    int
	Type      string
	Goal      string
	Days      int
	TimeStamp string
	Updated   string
}
type WorkoutDay struct {
	ID            int
	UserID        int
	WorkoutPlanID int
	DayName       string
	FocusArea     string
	TimeStamp     string
	Updated       string
}

type WorkoutDayExercise struct {
	ID            int
	WorkoutDayID  int
	ExerciseID    int
	SetsCount     int
	RepsText      string
	RestSeconds   int
	ExerciseOrder int
	Minutes       string
}

type Exercise struct {
	ID           int
	Name         string
	MuscleGroup  string
	Equipment    string
	Difficulty   string
	ExerciseType string
	Instructions string
	VideoURL     string
	TimeStamp    string
	Updated      string
}

type WeightLog struct {
	ID        int
	UserID    int
	Weight    float64
	LogDate   string
	Note      string
	TimeStamp string
	Updated   string
}

type WorkoutLog struct {
	ID              int
	UserID          int
	WorkoutDayID    int
	CompletedDate   string
	DurationMinutes int
	Note            string
	TimeStamp       string
	Updated         string
}

type ExerciseLog struct {
	ID              int
	WorkoutLogID    int
	ExerciseID      int
	SetNumber       int
	Reps            int
	Weight          float64
	DurationMinutes int
	TimeStamp       string
	Updated         string
}

type ChatMessage struct {
	ID        int64     `json:"id"`
	Sender    string    `json:"sender"`
	Message   string    `json:"message"`
	CreatedAt time.Time `json:"created_at"`
}
