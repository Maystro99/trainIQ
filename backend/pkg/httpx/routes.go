package httpx

import (
	"TrainIQ/pkg/auth"
	"TrainIQ/pkg/chatBot"
	"TrainIQ/pkg/exerciseLogs"
	"TrainIQ/pkg/exercises"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/plans"
	"TrainIQ/pkg/profile"
	weightlogs "TrainIQ/pkg/weightLogs"
	"TrainIQ/pkg/workoutDayExercises"
	"TrainIQ/pkg/workoutDays"
	"TrainIQ/pkg/workoutLogs"
	"TrainIQ/pkg/workoutPlans"
	"net/http"
)

func Routes() {
	http.HandleFunc("/api/login", middleware.PublicApply(auth.LoginHandler))
	http.HandleFunc("/api/register", middleware.PublicApply(auth.RegisterHandler))
	http.HandleFunc("/api/verify", middleware.PublicApply(auth.VerifyHandler))
	http.HandleFunc("/api/resend", middleware.PublicApply(auth.ResendCodeHandler))
	http.HandleFunc("/api/logout", middleware.Apply(auth.LogoutHandler))

	http.HandleFunc("/api/profile", middleware.Apply(profile.ProfileHandler))
	http.HandleFunc("/api/plan", middleware.Apply(plans.PlanHandler))
	http.HandleFunc("/api/workout/plan", middleware.Apply(workoutPlans.WorkoutPlansHandler))
	http.HandleFunc("/api/exercise", middleware.Apply(exercises.ExercisesHandler))
	http.HandleFunc("/api/workout/days", middleware.Apply(workoutDays.WorkoutDaysHandler))
	http.HandleFunc("/api/workout/day/exercises", middleware.Apply(workoutDayExercises.WorkoutDayExercisesHandler))

	http.HandleFunc("/api/logs/weight", middleware.Apply(weightlogs.WeightLogsHandler))
	http.HandleFunc("/api/logs/workout", middleware.Apply(workoutLogs.WorkoutLogsHandler))
	http.HandleFunc("/api/logs/exercise", middleware.Apply(exerciseLogs.ExerciseLogsHandler))
	http.HandleFunc("/api/chat", middleware.Apply(chatBot.ChatBotHandler))

}
