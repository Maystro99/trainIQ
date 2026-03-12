package sessions

import (
	"crypto/rand"
	"encoding/hex"
)

func GenerateToken(n int) string {
	bytes := make([]byte, n)
	_, err := rand.Read(bytes)
	if err != nil {
		panic("cannot generate secure token")
	}
	return hex.EncodeToString(bytes)
}
