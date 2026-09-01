package auth

import (
	"fmt"
	"log"
	"net/smtp"
)

func SendVerificationEmail(email, token string) error {
	from := "train.iq27@gmail.com"
	password := "nklolrjrrpmofazr"
	smtpHost := "smtp.gmail.com"
	smtpPort := "587"
	log.Println("token: ", token)
	msg := fmt.Sprintf("Subject: Email Verification\n\nYour verification code is: %s\n", token)
	auth := smtp.PlainAuth("", from, password, smtpHost)
	return smtp.SendMail(smtpHost+":"+smtpPort, auth, from, []string{email}, []byte(msg))
}
