package validators

import (
	"regexp"
	"unicode"
)

var emailPattern = regexp.MustCompile(`^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$`)

// IsValidRegister validates all fields accepted by the register endpoint.
// It returns the first invalid field so callers can identify the bad input.
func IsValidRegister(username, email, password string) (string, bool) {
	if !IsValidUsername(username) {
		return "username", false
	}
	if !IsValidEmail(email) {
		return "email", false
	}
	if !IsValidPassword(password) {
		return "password", false
	}

	return "", true
}

func IsValidUsername(username string) bool {
	if len(username) < 3 || len(username) > 20 {
		return false
	}
	for _, ch := range username {
		if !unicode.IsLetter(ch) {
			return false
		}
	}
	return true
}

func IsValidEmail(email string) bool {
	return len(email) <= 150 && emailPattern.MatchString(email)
}

func IsValidPassword(password string) bool {
	if len(password) < 8 || len(password) > 72 {
		return false
	}

	var hasUpper, hasLower, hasNumber, hasSpecial bool
	for _, ch := range password {
		switch {
		case unicode.IsUpper(ch):
			hasUpper = true
		case unicode.IsLower(ch):
			hasLower = true
		case unicode.IsDigit(ch):
			hasNumber = true
		case unicode.IsPunct(ch) || unicode.IsSymbol(ch):
			hasSpecial = true
		}
	}

	return hasUpper && hasLower && hasNumber && hasSpecial
}
