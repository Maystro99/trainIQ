package workoutDayExercises

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/database/queries"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"context"
	"database/sql"
	"fmt"
	"strings"
)

func CreateWorkoutDayExercises(workoutPlanID int, place string) error {
	place = strings.ToLower(strings.TrimSpace(place))
	if place != "gym" && place != "home" {
		return fmt.Errorf("training place must be gym or home")
	}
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

	if err := CreateWorkoutDayExercisesTx(context.Background(), tx, workoutPlanID, place); err != nil {
		return err
	}
	return tx.Commit()
}

func CreateWorkoutDayExercisesTx(ctx context.Context, tx *sql.Tx, workoutPlanID int, place string) error {
	if _, _, err := queries.GetWorkoutDaySettings(ctx, tx, workoutPlanID); err != nil {
		return err
	}
	var goal string
	if err := tx.QueryRowContext(ctx, "SELECT goal FROM fitness_app.workout_plans WHERE id = ?", workoutPlanID).Scan(&goal); err != nil {
		return err
	}
	minutes := ""
	switch goal {
	case global.GoalWeightLoss:
		minutes = "30-45"
	case global.GoalWeightGain:
		minutes = "20-30"
	default:
		return fmt.Errorf("unsupported cardio goal %q", goal)
	}
	days, err := queries.GetExerciseGenerationDays(ctx, tx, workoutPlanID)
	if err != nil {
		return err
	}
	if len(days) == 0 {
		return fmt.Errorf("create workout days before generating exercises")
	}
	for _, day := range days {
		groups, err := helpers.WorkoutExerciseGroups(day.FocusArea)
		if err != nil {
			return err
		}
		if len(groups) == 0 {
			continue
		}
		exists, err := queries.HasWorkoutDayExercises(ctx, tx, day.ID)
		if err != nil {
			return err
		}
		if !exists {
			offsets := make(map[string]int)
			for order, group := range groups {
				exerciseID, err := queries.GetGenerationExerciseID(ctx, tx, group, place, offsets[group])
				if err != nil {
					return fmt.Errorf("select exercise for day %d, group %s: %w", day.ID, group, err)
				}
				offsets[group]++
				if err := queries.AddGeneratedWorkoutDayExercise(ctx, tx, day.ID, exerciseID, order+1); err != nil {
					return err
				}
			}
		}
		if err := queries.EnsureWorkoutDayCardio(ctx, tx, day.ID, place, minutes); err != nil {
			return fmt.Errorf("add cardio for day %d: %w", day.ID, err)
		}
	}
	return nil
}
