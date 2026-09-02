package queries

import (
	"TrainIQ/pkg/database"
	"errors"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

func AddUser(username, email, password string) error {
	query := `
		INSERT INTO fitness_app.users (username, email, password_hash)
		VALUES (?, ?, ?);
	`
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = database.MySQL.Exec(query, username, email, hashedPassword)
	return err
}

func CheckCredential(username, password string) (int, error) {
	var userId int
	var hashedPassword string
	query := `
		SELECT id, password_hash 
		FROM fitness_app.users 
		WHERE username = ?
	`
	err := database.MySQL.QueryRow(query, strings.ToLower(username)).Scan(&userId, &hashedPassword)
	if err != nil {
		return 0, err
	}
	if bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(password)) != nil {
		return 0, errors.New("invalid credentials")
	}
	return userId, nil
}

func CheckUserExists(username, email string) (bool, string, error) {
	var exists int

	err := database.MySQL.QueryRow("SELECT COUNT(*) FROM users WHERE username = ?", username).Scan(&exists)
	if err != nil {
		return false, "", err
	}
	if exists > 0 {
		return true, "Username already taken", nil
	}

	err = database.MySQL.QueryRow("SELECT COUNT(*) FROM users WHERE email = ?", email).Scan(&exists)
	if err != nil {
		return false, "", err
	}
	if exists > 0 {
		return true, "Email already registered", nil
	}

	return false, "", nil
}
