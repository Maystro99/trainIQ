package middleware

const path = "Middleware"

// func Logger(r *http.Request) {
// 	logged := global.Log{}
// 	session, err := AuthMW(r)
// 	logged.Headers = getHeaders(r)
// 	logged.Level = "INFO"
// 	logged.UserID = session.UserID
// 	logged.Method = r.Method
// 	logged.Body = getBody(r)
// 	logged.Url = r.URL.Path

// 	if strings.Contains(logged.Url, "/admin/") {
// 		logged.Level = "ADMIN"
// 	}

// 	err = queries.SetLog(logged)
// 	if err != nil {
// 		log.Printf("error %s:{ LOG } - %v", path, err)
// 	}
// }

// func getHeaders(r *http.Request) string {
// 	r2 := r.Clone(r.Context())
// 	cookies := r2.Cookies()
// 	r2.Header.Del("Cookie")

// 	redactableCookies := []string{"session", "jwt"}

// 	for _, cookie := range cookies {

// 		if slices.Contains(redactableCookies, cookie.Name) {
// 			sha := sha1.New()
// 			sha.Write([]byte(cookie.Value))
// 			hash := fmt.Sprintf("%x", sha.Sum(nil))
// 			short := hash
// 			if len(hash) > 10 {
// 				short = hash[:5] + "-" + hash[5:10]
// 			}
// 			cookie.Value = fmt.Sprintf(
// 				"[REDACTED] - {%s}",
// 				short,
// 			)
// 		}
// 		r2.AddCookie(cookie)
// 	}
// 	dump, _ := httputil.DumpRequest(r2, false)
// 	return string(dump)
// }

// func getBody(r *http.Request) string {
// 	if r.Body == nil {
// 		return ""
// 	}

// 	bodyBytes, err := io.ReadAll(r.Body)
// 	if err != nil {
// 		return ""
// 	}
// 	defer r.Body.Close()

// 	// Restore body for later handlers
// 	r.Body = io.NopCloser(bytes.NewBuffer(bodyBytes))

// 	var out strings.Builder

// 	r2 := r.Clone(r.Context())
// 	r2.Body = io.NopCloser(bytes.NewReader(bodyBytes))

// 	redactablesFields := []string{"body", "password", "image"}
// 	redactablesFiles := []string{"image"}

// 	if err := r2.ParseMultipartForm(5 << 20); err == nil {
// 		if len(r2.PostForm) > 0 {
// 			for _, redactable := range redactablesFields {
// 				if r2.PostForm.Has(redactable) {
// 					r2.PostForm.Set(redactable, "REDACTED")
// 				}
// 			}
// 			for _, redactable := range redactablesFiles {
// 				if _, exists := (r2.MultipartForm.File[redactable]); exists {
// 					r2.PostForm.Set(redactable, "REDACTED")
// 				}
// 			}
// 			b, _ := json.MarshalIndent(r2.PostForm, "", "  ")
// 			out.WriteString("PostForm:\n")
// 			out.Write(b)
// 			out.WriteString("\n")
// 		}
// 	}

// 	var data map[string]any
// 	if err := json.Unmarshal(bodyBytes, &data); err == nil && len(data) > 0 {
// 		for _, redactable := range redactablesFields {
// 			if _, ok := data[redactable]; ok {
// 				data[redactable] = "REDACTED"
// 			}
// 		}
// 		b, _ := json.MarshalIndent(data, "", "  ")
// 		out.WriteString("JSON:\n")
// 		out.Write(b)
// 		out.WriteString("\n")
// 	}

// 	return out.String()
// }

// func StartLogsCleanup() {
// 	go func() {
// 		ticker := time.NewTicker(global.TimeToCleanLogs)
// 		defer ticker.Stop()
// 		queryDeleteByTime := fmt.Sprintf(
// 			`
// 				DELETE FROM logs WHERE created_at < datetime('now', '-%s');
// 			`, global.LogsLifeSpan,
// 		)

// 		queryGetNumberOfLogs := `
// 			SELECT COUNT(1) FROM logs;
// 		`

// 		queryDeleteByCount := fmt.Sprintf(
// 			`
// 				DELETE
// 				FROM logs
// 				WHERE log_id NOT IN (
// 					SELECT log_id
// 					FROM logs
// 					ORDER BY created_at DESC
// 					LIMIT %d
// 				)
// 			`,
// 			global.NumberOfMaxLogs,
// 		)

// 		for range ticker.C {
// 			_, err := global.DB.Exec(queryDeleteByTime)
// 			if err != nil {
// 				log.Printf("error %s:{ CLEANER1 } - %v", path, err)
// 			}
// 			var count int
// 			err = global.DB.QueryRow(queryGetNumberOfLogs).Scan(&count)
// 			if err == nil && count > global.NumberOfMaxLogs {
// 				_, er := global.DB.Exec(queryDeleteByCount)
// 				if er != nil {
// 					log.Printf("error %s:{ CLEANER2 } - %v", path, er)
// 				}
// 			}
// 		}

// 	}()
// }
