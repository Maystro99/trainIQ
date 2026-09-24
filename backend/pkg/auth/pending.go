package auth

import (
	"TrainIQ/pkg/global"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math/big"
	"time"
)

func verificationCode() (string, error) {
	n, err := rand.Int(rand.Reader, big.NewInt(1000000))
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%06d", n.Int64()), nil
}
func codeHash(code string) string {
	hash := sha256.Sum256([]byte(code))
	return hex.EncodeToString(hash[:])
}
func CleanupPending(ctx context.Context) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			global.Mu.Lock()
			for email, user := range global.PendingUsers {
				if !user.Busy && now.After(user.Expires) {
					delete(global.PendingUsers, email)
				}
			}
			global.Mu.Unlock()
		}
	}
}
