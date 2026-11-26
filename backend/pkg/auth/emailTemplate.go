package auth

import (
	"bytes"
	"fmt"
	"html/template"
	"mime"
	"mime/multipart"
	"net/textproto"
	"strings"
)

// Email clients ignore external CSS, so the layout uses a table with inline styles.
var verificationHTML = template.Must(template.New("verification").Parse(`<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:#f3f6fa;">
<div style="display:none;max-height:0;overflow:hidden;">Your TrainIQ verification code is {{.Code}}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6fa;padding:32px 16px;">
<tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<tr><td style="background:#2563eb;padding:28px 32px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="width:40px;height:40px;background:#ffffff;border-radius:10px;text-align:center;font-size:22px;font-weight:800;color:#2563eb;">T</td>
<td style="padding-left:12px;font-size:22px;font-weight:700;color:#ffffff;">TrainIQ</td>
</tr></table>
</td></tr>
<tr><td style="padding:32px 32px 8px;">
<h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Verify your email</h1>
<p style="margin:0;font-size:15px;line-height:22px;color:#475569;">Enter this code in the app to finish creating your account.</p>
</td></tr>
<tr><td align="center" style="padding:24px 32px;">
<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:20px 0;font-size:36px;font-weight:800;letter-spacing:10px;color:#2563eb;font-family:'SF Mono',Menlo,Consolas,monospace;">{{.Code}}</div>
<p style="margin:14px 0 0;font-size:13px;color:#64748b;">This code expires in 90 seconds.</p>
</td></tr>
<tr><td style="padding:0 32px 32px;">
<p style="margin:0;padding-top:20px;border-top:1px solid #e2e8f0;font-size:12px;line-height:18px;color:#94a3b8;">If you didn't create a TrainIQ account, you can safely ignore this email. Never share this code with anyone.</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`))

func buildVerificationMessage(from, to, code string) ([]byte, error) {
	var html bytes.Buffer
	if err := verificationHTML.Execute(&html, struct{ Code string }{code}); err != nil {
		return nil, err
	}
	text := fmt.Sprintf("Your TrainIQ verification code is: %s\r\n\r\nIt expires in 90 seconds. If you didn't create an account, ignore this email.\r\n", code)

	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	for _, part := range []struct{ contentType, content string }{
		{"text/plain; charset=UTF-8", text},
		{"text/html; charset=UTF-8", html.String()},
	} {
		p, err := w.CreatePart(textproto.MIMEHeader{
			"Content-Type":              {part.contentType},
			"Content-Transfer-Encoding": {"8bit"},
		})
		if err != nil {
			return nil, err
		}
		if _, err = p.Write([]byte(part.content)); err != nil {
			return nil, err
		}
	}
	if err := w.Close(); err != nil {
		return nil, err
	}

	// Strip CR/LF so a hostile address cannot inject extra headers.
	clean := strings.NewReplacer("\r", "", "\n", "")
	var msg bytes.Buffer
	fmt.Fprintf(&msg, "From: TrainIQ <%s>\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary=%s\r\n\r\n",
		clean.Replace(from), clean.Replace(to), mime.QEncoding.Encode("UTF-8", "Your TrainIQ verification code"), w.Boundary())
	msg.Write(body.Bytes())
	return msg.Bytes(), nil
}
