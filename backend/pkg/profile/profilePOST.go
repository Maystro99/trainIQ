package profile

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"TrainIQ/pkg/helpers"
	"TrainIQ/pkg/middleware"
	"TrainIQ/pkg/plans"
	"TrainIQ/pkg/responses"
	"TrainIQ/pkg/validators"
	"TrainIQ/pkg/workoutDayExercises"
	"TrainIQ/pkg/workoutDays"
	"database/sql"
	"errors"
	"net/http"
	"strings"
)

func handlePost(w http.ResponseWriter, r *http.Request) {
	var request global.Profile
	if err := responses.JsonRequest(w, r, path, &request); err != nil {
		return
	}
	request.Place = strings.ToLower(strings.TrimSpace(request.Place))
	if request.Place != "gym" && request.Place != "home" {
		responses.InvalidRequest(w, path)
		return
	}
	if !validators.IsValidAge(request.Age) ||
		(strings.ToLower(strings.TrimSpace(request.Gender)) != "male" && strings.ToLower(strings.TrimSpace(request.Gender)) != "female") ||
		!validators.Decimal(request.Height, 0.01, 999.99) ||
		!validators.Decimal(request.Weight, 0.01, 999.99) ||
		!validators.Decimal(request.TargetWeight, 0.01, 999.99) ||
		(strings.ToLower(strings.TrimSpace(request.Goal)) != global.GoalWeightLoss && strings.ToLower(strings.TrimSpace(request.Goal)) != global.GoalWeightGain) ||
		!validators.IsValidTrainingDays(request.ActivityLevel, request.TrainingDays) {
		responses.InvalidRequest(w, path)
		return
	}
	if _, err := helpers.ParseBodyFat(request.BodyFat); err != nil || len(request.BodyFat) > 30 {
		responses.InvalidRequest(w, path)
		return
	}
	request.Gender = strings.ToLower(strings.TrimSpace(request.Gender))
	request.Goal = strings.ToLower(strings.TrimSpace(request.Goal))
	request.ActivityLevel = strings.ToLower(strings.TrimSpace(request.ActivityLevel))
	session, _ := middleware.AuthMW(r)
	request.UserID = session.UserID
	// Validate all derived values before persisting any part of the profile.
	if _, _, err := plans.Nutrition(request); err != nil {
		responses.InvalidRequest(w, path)
		return
	}
	ctx := r.Context()
	tx, err := database.MySQL.BeginTx(ctx, nil)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	defer tx.Rollback()
	// Serializes concurrent creation for this user, including recovery of legacy partial profiles.
	var userID int
	if err = tx.QueryRowContext(ctx, "SELECT id FROM users WHERE id=? AND is_deleted=0 FOR UPDATE", request.UserID).Scan(&userID); err != nil {
		responses.DBError(w, err, path)
		return
	}
	var profileID int
	err = tx.QueryRowContext(ctx, "SELECT id FROM user_profiles WHERE user_id=?", request.UserID).Scan(&profileID)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		responses.DBError(w, err, path)
		return
	}
	if profileID != 0 {
		var plansCount, workoutCount int
		if err = tx.QueryRowContext(ctx, "SELECT (SELECT COUNT(*) FROM plans WHERE user_id=?), (SELECT COUNT(*) FROM workout_plans WHERE user_id=?)", request.UserID, request.UserID).Scan(&plansCount, &workoutCount); err != nil {
			responses.DBError(w, err, path)
			return
		}
		// Only the legacy profile-only failure state can be safely repaired without deleting history.
		if plansCount != 0 || workoutCount != 0 {
			responses.JsonResponse(w, path, "Profile already exists", http.StatusConflict)
			return
		}
		_, err = tx.ExecContext(ctx, "UPDATE user_profiles SET age=?,gender=?,height_cm=?,weight_kg=?,body_fat=?,target_weight_kg=?,goal=?,activity_level=?,training_days_per_week=?,place=?,is_deleted=0 WHERE id=?", request.Age, request.Gender, request.Height, request.Weight, request.BodyFat, request.TargetWeight, request.Goal, request.ActivityLevel, request.TrainingDays, request.Place, profileID)
	} else {
		_, err = tx.ExecContext(ctx, "INSERT INTO user_profiles (user_id,age,gender,height_cm,weight_kg,body_fat,target_weight_kg,goal,activity_level,training_days_per_week,place) VALUES (?,?,?,?,?,?,?,?,?,?,?)", request.UserID, request.Age, request.Gender, request.Height, request.Weight, request.BodyFat, request.TargetWeight, request.Goal, request.ActivityLevel, request.TrainingDays, request.Place)
	}
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err = plans.CreatePlanTx(ctx, tx, request); err != nil {
		responses.DBError(w, err, path)
		return
	}
	result, err := tx.ExecContext(ctx, "INSERT INTO workout_plans (user_id,type,goal,days_per_week) VALUES (?,?,?,?)", request.UserID, helpers.GetRecommendedSplitTypes(request.TrainingDays), request.Goal, request.TrainingDays)
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	workoutPlanID, err := result.LastInsertId()
	if err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err = workoutDays.SaveWorkoutDaysTx(ctx, tx, int(workoutPlanID), false); err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err = workoutDayExercises.CreateWorkoutDayExercisesTx(ctx, tx, int(workoutPlanID), request.Place); err != nil {
		responses.DBError(w, err, path)
		return
	}
	if err = tx.Commit(); err != nil {
		responses.DBError(w, err, path)
		return
	}
	responses.SuccussCreated(w, path)
}
