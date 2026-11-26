package queries

import (
	"TrainIQ/pkg/database"
	"TrainIQ/pkg/global"
	"context"
	"database/sql"
	"errors"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// Generated once at process initialization; never tied to an account or a secret.
var dummyCredentialHash = func() []byte {
	hash, err := bcrypt.GenerateFromPassword([]byte("unusable-login-comparison"), bcrypt.DefaultCost)
	if err != nil {
		panic("cannot initialize credential comparison")
	}
	return hash
}()

var ErrCredentials = errors.New("invalid credentials")

func AddVerifiedUser(ctx context.Context, username, email string, hash []byte) error {
	_, err := database.MySQL.ExecContext(ctx, "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)", username, email, hash)
	return err
}

func CheckCredential(ctx context.Context, username, password string) (int, error) {
	var userId int
	var hashedPassword string
	query := `
		SELECT id, password_hash
		FROM users
		WHERE username = ? AND is_deleted = 0
	`
	err := database.MySQL.QueryRowContext(ctx, query, strings.ToLower(strings.TrimSpace(username))).Scan(&userId, &hashedPassword)
	if errors.Is(err, sql.ErrNoRows) {
		_ = bcrypt.CompareHashAndPassword(dummyCredentialHash, []byte(password))
		return 0, ErrCredentials
	}
	if err != nil {
		return 0, err
	}
	if bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(password)) != nil {
		return 0, ErrCredentials
	}
	return userId, nil
}

func CheckUserExists(ctx context.Context, username, email string) (bool, string, error) {
	var exists int

	err := database.MySQL.QueryRowContext(ctx, "SELECT COUNT(*) FROM users WHERE username = ?", username).Scan(&exists)
	if err != nil {
		return false, "", err
	}
	if exists > 0 {
		return true, "Username already taken", nil
	}

	err = database.MySQL.QueryRowContext(ctx, "SELECT COUNT(*) FROM users WHERE email = ?", email).Scan(&exists)
	if err != nil {
		return false, "", err
	}
	if exists > 0 {
		return true, "Email already registered", nil
	}

	return false, "", nil
}

func AddProfile(ctx context.Context, profile global.Profile) error {
	query := `
		INSERT INTO user_profiles (user_id, age, gender, height_cm, weight_kg, body_fat, target_weight_kg, goal, activity_level, training_days_per_week, place)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`
	_, err := database.MySQL.ExecContext(ctx, query, profile.UserID, profile.Age, profile.Gender, profile.Height, profile.Weight, profile.BodyFat, profile.TargetWeight, profile.Goal, profile.ActivityLevel, profile.TrainingDays, profile.Place)
	return err
}

func GetProfile(ctx context.Context, userID int) (global.Profile, error) {
	query := `
		SELECT
			id,
			user_id,
			age,
			gender,
			height_cm,
			weight_kg,
			body_fat,
			target_weight_kg,
			goal,
			activity_level,
			training_days_per_week,
			place,
			created_at,
			updated_at
		FROM user_profiles
		WHERE user_id = ? AND is_deleted = 0
	`

	var profile global.Profile
	err := database.MySQL.QueryRowContext(ctx, query, userID).Scan(
		&profile.ID,
		&profile.UserID,
		&profile.Age,
		&profile.Gender,
		&profile.Height,
		&profile.Weight,
		&profile.BodyFat,
		&profile.TargetWeight,
		&profile.Goal,
		&profile.ActivityLevel,
		&profile.TrainingDays,
		&profile.Place,
		&profile.TimeStamp,
		&profile.Updated,
	)
	if err != nil {
		return global.Profile{}, err
	}

	return profile, nil
}

// GetUsername returns the display name stored for a user.
func GetUsername(ctx context.Context, userID int) (string, error) {
	var username string
	err := database.MySQL.QueryRowContext(ctx, `SELECT username FROM users WHERE id = ?`, userID).Scan(&username)
	return username, err
}
