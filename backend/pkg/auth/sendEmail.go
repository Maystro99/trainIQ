package auth

import (
	"fmt"
	"log"
	"net/smtp"
	"os"
)

var verificationEmailSender = SendVerificationEmail

func SendVerificationEmail(email, token string) error {
	from := os.Getenv("SMTP_FROM")
	password := os.Getenv("SMTP_PASSWORD")
	if from == "" || password == "" {
		return fmt.Errorf("SMTP_FROM and SMTP_PASSWORD must be configured")
	}
	smtpHost := os.Getenv("SMTP_HOST")
	if smtpHost == "" {
		smtpHost = "smtp.gmail.com"
	}
	smtpPort := os.Getenv("SMTP_PORT")
	if smtpPort == "" {
		smtpPort = "587"
	}
	log.Println("token: ", token)
	msg := fmt.Sprintf("Subject: Email Verification\n\nYour verification code is: %s\n", token)
	auth := smtp.PlainAuth("", from, password, smtpHost)
	return smtp.SendMail(smtpHost+":"+smtpPort, auth, from, []string{email}, []byte(msg))
}
