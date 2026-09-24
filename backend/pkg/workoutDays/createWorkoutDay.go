package workoutDays

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/helpers"
	"context"
	"database/sql"
	"fmt"
	"time"
)

// CreateWorkoutDays initializes a Monday-to-Sunday schedule for a workout plan.
// Repeated calls fill missing days without changing existing days.
func CreateWorkoutDays(workoutPlanID int) error {
	return saveWorkoutDays(workoutPlanID, false)
}

// UpdateWorkoutDays refreshes the schedule from the plan's current split and
// training-day count. Call it from your weekly job after updating the plan.
// Existing day IDs are preserved so workout logs keep their references.
func UpdateWorkoutDays(workoutPlanID int) error {
	return saveWorkoutDays(workoutPlanID, true)
}

func saveWorkoutDays(workoutPlanID int, update bool) error {
	if workoutPlanID <= 0 {
		return fmt.Errorf("workout plan ID must be positive")
	}
	if database.MySQL == nil {
		return fmt.Errorf("database is not initialized")
	}
	tx, err := database.MySQL.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if err := SaveWorkoutDaysTx(context.Background(), tx, workoutPlanID, update); err != nil {
		return err
	}
	return tx.Commit()
}

func SaveWorkoutDaysTx(ctx context.Context, tx *sql.Tx, workoutPlanID int, update bool) error {
	// Serialize initialization and updates for the same plan.
	split, trainingDays, err := queries.GetWorkoutDaySettings(ctx, tx, workoutPlanID)
	if err != nil {
		return fmt.Errorf("get workout plan: %w", err)
	}
	focuses, err := helpers.WeeklyFocus(split, trainingDays)
	if err != nil {
		return err
	}
	for i, focus := range focuses {
		dayName := time.Weekday((i + 1) % 7).String()
		if err := queries.SaveWorkoutDay(ctx, tx, workoutPlanID, dayName, focus, update); err != nil {
			return fmt.Errorf("save %s: %w", dayName, err)
		}
	}
	return nil
}
