# Backend Hard Test Results

## Remediation and verification — 2026-09-24

The findings, route outcomes, load numbers and charts below this section describe the **original pre-fix backend**. They have not been relabeled as post-fix performance results.

Implemented after the audit at the user's request:

- **BUG-001:** reject inconsistent calculated calorie/macronutrient allocations before persistence. Normal profiles still generate plans; existing plans are not rewritten.
- **BUG-002 / BUG-003:** route-specific Allow headers on 405 responses and JSON middleware/authentication/throttle/admission errors, retaining Retry-After.
- **BUG-004:** preserve nonblank custom catalog video URLs across startup.
- **SEC-001:** remove raw verification-code logging and incidental login user-ID logging.
- **SEC-002:** unknown accounts perform a default-cost bcrypt comparison instead of returning immediately; login normalizes surrounding username whitespace. Existing registration 409 disclosure remains part of the API contract.
- **SEC-003:** store SHA-256 session-token digests and migrate legacy raw tokens once without changing cookie expiry. Snapshot refresh purges sessions, redacts password hashes, compacts the file and restricts its permissions.
- Add foreign keys for exercise-log exercise references and workout-day users. Invalid legacy references cause an actionable startup failure rather than data loss.
- Serialize exercise-set writes on the parent workout log: identical retries succeed without duplicate rows; conflicting payloads return 409. Legacy duplicate rows remain intact.
- Hide deleted plans' days/scheduled exercises and reject new workouts against those days, while retaining historical workout-log access.
- Use MYSQL_DATABASE consistently instead of hardcoding fitness_app; add catalog/set/date-history indexes; restore aggregate metrics including goroutines and database pool waits.

**Verification:** 114 real HTTP requests against a race-instrumented Go server with disposable MySQL 8.0.45, a non-default `qa_custom` schema, legacy schema/session/snapshot fixtures and local SMTP/AI substitutes. All 33 grouped assertions passed. These covered all route-specific Allow/OPTIONS headers, authenticated read/write smoke flows, cross-user denial, digest storage and cookie authentication, logout, eight concurrent identical exercise-set writes, conflicting retries, deleted-parent visibility, FK rejection, snapshot redaction/permissions, forced admission 503, metric emission, restart/idempotent migration, and deliberate orphan migration failure/recovery without deleting history. No runtime race detector report occurred.

Four wrong-password samples per path averaged **671.14 ms for an existing user and 667.50 ms for a missing user** under the race detector. This confirms removal of the former immediate-return path in this small sample; these race-build latencies are not comparable with the original release-build performance charts.

`go test ./...`, `go test -race ./...` and `go vet ./...` pass; the repository still has no Go test files. Regression drivers and fixtures were temporary and removed. No real credentials, existing application data or external provider were used. The original full load sweep was not repeated, so no post-fix capacity increase is claimed.

**Deployment:** stop old backend instances before the digest migration; mixed old/new session formats are unsupported. Startup will refuse legacy orphan references until explicitly repaired. The API/database rate and admission limits remain enabled. Single-IP login throttling and deliberate overload rejection remain expected behavior. Schedule pagination, large-history query redesign, proxy configuration and real-provider integration remain future workload/deployment validation rather than claimed fixes. See [backend upgrade notes](backend/README.md#upgrading-session-storage-and-data-integrity).

## Executive Summary

Tested on 2026-09-24 against an isolated instance of the unchanged backend.

- **15 registered paths; 20 business method/path operations; 15 middleware OPTIONS operations. All 35 were directly exercised.** No root/health/admin/upload/WebSocket endpoint is registered.
- Coverage outcomes: **28 PASS, 3 FAIL, 4 WARNING, 0 NOT TESTED**. PASS is scoped to executed checks, not a guarantee that the endpoint has no defects. Shared protocol defects remain documented below.
- **87,372 HTTP requests** to the backend: 380 primary functional, 44 follow-up, 120 user-journey, 14 final probes, and 86,814 measured load requests. SMTP exchanges and backend-to-local-provider calls are not included.
- Highest tested concurrency: **1,000 virtual users**. Highest zero-error stable ramp stage: **100 users**; highest zero-error short observation: **500 users** in the five-second spike. Maximum observed total throughput: **3420.40 requests/s**; maximum successful throughput: **3371.94 requests/s**. Worst measured workload p95: **488.79 ms**.
- Major findings: verification codes in logs; inconsistent calorie/macronutrient targets; username-dependent login timing; missing database reference constraints; absent Allow headers on 405; inconsistent JSON error format. Duplicate exercise sets and deleted-plan child visibility require product-policy decisions.
- No successful SQL injection, cross-user read/write, anonymous protected-resource access, or server crash was observed in the executed checks. This does not prove absence of vulnerabilities.
- Source and dependency files were not modified. Existing application data and real email/AI providers were not used. Only this report, chart PNGs, and chart-verification measurement JSON are retained.

## Test Environment

| Item | Configuration |
| --- | --- |
| OS | Ubuntu 24.04.5 LTS, Linux amd64 |
| CPU | Intel Core Ultra 7 155H; 22 logical CPUs |
| RAM | 15,405 MiB physical; about 8,615 MiB available at initial inspection; 4,095 MiB swap, initially unused |
| Go | go.mod requires 1.26.1; module commands used Go 1.26.1 auto toolchain; global Go is 1.26.0 |
| Database | Isolated Docker MySQL **8.0.45**, InnoDB; 4-CPU/1-GiB container cap; 128-MiB buffer pool; loopback TCP |
| Backend | Normal `go build` binary; GOMAXPROCS=4; temporary working directory; port 39090; default admission/rate limits |
| Tools | Go test/race/vet, Python aiohttp HTTP client/load driver, PyMySQL, psutil, bcrypt, local aiosmtpd, matplotlib, Docker CLI |
| External services | Loopback SMTP sink and Responses-shaped local HTTP stub. No real email, SMS, payment, or AI requests |
| Load data | 1,050 synthetic load users; each has a profile, nutrition/workout plan, seven days, 28 scheduled exercises, ten weight logs, one workout log, ten exercise sets and ten assistant chat messages. Functional users are separate. Catalog seeded by the unchanged application. |
| Network/load generator | Client, Go server and Docker database share this host; latency includes client scheduling and loopback/Docker transport |

The server loads `.env` optionally, validates capacity settings, initializes/migrates MySQL, seeds exercises, optionally snapshots to SQLite, registers routes, and starts net/http. Build from `backend/` with `go build`; run with the documented environment. The test process was launched outside the repository with explicit isolated values so the real `.env` was never loaded. Default startup and a final restart both succeeded on the isolated configuration.

Required database environment: MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER, MYSQL_PASSWORD. Other controls: SERVER_PORT, API_MAX_IN_FLIGHT, AUTH_MAX_IN_FLIGHT, CHAT_MAX_IN_FLIGHT, CORS_ALLOWED_ORIGINS, APP_ENV, COOKIE_SECURE, SQLITE_SNAPSHOT, SMTP_HOST/PORT/FROM/PASSWORD, OPENAI_API or OPENAI_API_KEY. The installed provider SDK also honors OPENAI_BASE_URL, used only to direct tests to the local stub. Values containing credentials are omitted.

Pool: 25 maximum open, 10 idle, five-minute maximum lifetime, one-minute idle lifetime. MySQL dial/read/write timeouts: 5/10/10 seconds. HTTP header/read/write/idle timeouts: 5/15/75/60 seconds; 16-KiB header setting. Handler contexts: normal authenticated 5 seconds, public 15 seconds, chat POST 65 seconds. Admission caps: API 100, authentication 16, chat POST 32; excess gets immediate 503. Per-user limiter: 5 requests/s, burst 12. Shared public authentication limiter: 2 requests/s per RemoteAddr IP, burst 3. Chat: 30 user messages/hour.

Authentication uses a random 64-character opaque session cookie, SQL lookup, 24-hour server expiry, one session per user, and exact User-Agent binding. Cookies are HttpOnly, SameSite=Lax; Secure depends on TLS or production/COOKIE_SECURE configuration. No JWT or role/admin model exists. CORS uses an exact origin allowlist; untrusted origins are rejected, absent Origin is permitted. Strict JSON parsing limits handled bodies to 32 KiB, rejects unknown fields and trailing values, and requires application/json. Profile/plan/workout-plan QUERY handlers ignore the body. All resource ownership is checked against the session, directly or via a parent record.

Direct dependencies include x/time; imported functionality includes MySQL, SQLite, godotenv, x/crypto bcrypt and openai-go. sqlmock, pq and coder/websocket appear in go.mod but no test suite, PostgreSQL runtime or WebSocket route was found. There are no upload or shell-command execution handlers.

**Scope limits:** short single-run measurements on synthetic, mostly small per-user histories; no production capacity claim; no public-network testing; real provider latency/quality, long-duration leak detection, reverse-proxy configuration, TLS deployment, distributed rate limiting and full historical migrations were not validated.

## Route Coverage

Inventory comes from `backend/pkg/httpx/routes.go` plus each handler’s method switch and middleware. No path parameters or URL query parameters are consumed by these registered handlers; filtering uses JSON bodies. Every handler is wrapped in CORS, capacity, context and metrics middleware. Protected handlers additionally use session lookup and user throttling.

| Method | Route | Auth | Result | Notes |
| ------ | ----- | ---- | ------ | ----- |
| POST | /api/login | Public | WARNING | Valid 200; injection/wrong credentials 400; burst 429; username timing disclosure. |
| POST | /api/register | Public | FAIL | Valid 200 through local SMTP; malformed inputs rejected; verification code logged (SEC-001). |
| POST | /api/verify | Public | PASS | Valid 201; malformed/invalid codes 400; five-attempt limit exercised. |
| POST | /api/resend | Public | FAIL | Valid 200 through local SMTP after 30 seconds; immediate retry 403; verification code logged. |
| POST | /api/logout | Session + own user ID | PASS | Own 200; another user 403; old cookie subsequently 401. |
| POST | /api/profile | Session; user derived from session | FAIL | Valid 201; duplicate 409; concurrent creation/rollback sound; calorie/macronutrient inconsistency. |
| QUERY | /api/profile | Session; own profile | PASS | Populated profile 200; anonymous/invalid/expired/revoked cookies 401. |
| QUERY | /api/plan | Session; own plan | PASS | Own active plan 200; protected. |
| QUERY | /api/workout/plan | Session; own plan | PASS | Own latest plan 200; protected. |
| QUERY | /api/exercise | Session; shared catalog | PASS | Single/list 200; invalid IDs 400; missing 404; SQL payload returns empty list. |
| QUERY | /api/workout/days | Session + resource ownership | WARNING | List 200; foreign ID 403; deleted parent plan still exposes days. |
| QUERY | /api/workout/day/exercises | Session + parent ownership | PASS | List 200; foreign item/day 403; negative/overflowing IDs rejected. |
| POST | /api/logs/weight | Session; owner from session | PASS | Valid 200; invalid values/ownership/date fields 400; stored text remains JSON data. |
| QUERY | /api/logs/weight | Session + ownership | PASS | Own list 200; foreign ID 403; bounded pagination. |
| POST | /api/logs/workout | Session + day ownership | PASS | Valid 200; another user’s day 403. |
| QUERY | /api/logs/workout | Session + log/day ownership | PASS | List 200; foreign item/filter parent 403; invalid pagination 400. |
| POST | /api/logs/exercise | Session + workout-log ownership | WARNING | Valid 200; foreign parent 403; identical set accepted twice (no idempotency). |
| QUERY | /api/logs/exercise | Session + parent ownership | PASS | List 200; foreign item/filter parent 403; missing ID 404. |
| POST | /api/chat | Session; own conversation + quota | WARNING | Local provider success 200/failure 502; atomic hourly quota 429; real provider not tested. |
| QUERY | /api/chat | Session; own messages | PASS | History 200; invalid pagination/body 400; bounded response. |
| OPTIONS | /api/login | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/register | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/verify | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/resend | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/logout | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/profile | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/plan | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/workout/plan | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/exercise | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/workout/days | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/workout/day/exercises | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/logs/weight | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/logs/workout | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/logs/exercise | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |
| OPTIONS | /api/chat | Public; trusted origin | PASS | Executed allowed-origin preflight → 204; middleware handles before authentication. |

### Source-derived request/resource inventory

The following augments the method coverage above. All body fields listed are JSON fields; optional ID=0 means list where supported. All private resources require ownership even when only “Session” is shown above.

| Method / route | Handler | Body / filters | Database resources |
| --- | --- | --- | --- |
| POST /api/login | auth.LoginHandler | username, password | users, sessions |
| POST /api/register | auth.RegisterHandler | username, email, password | users lookup; in-memory pending users |
| POST /api/verify | auth.VerifyHandler | email, token | users insert; pending users |
| POST /api/resend | auth.ResendCodeHandler | email | pending users; local SMTP |
| POST /api/logout | auth.LogoutHandler | userId | sessions delete |
| POST /api/profile | profile.ProfileHandler → handlePost | age, gender, height, weight, body_fat, target_weight, goal, activity_level, training_days, place | users lock, user_profiles, plans, workout_plans, workout_days, workout_day_exercises, exercises |
| QUERY /api/profile | profile.ProfileHandler → handleQuery | No body required; handler ignores body | user_profiles |
| QUERY /api/plan | plans.PlanHandler → handleQuery | No body required; handler ignores body | plans |
| QUERY /api/workout/plan | workoutPlans.WorkoutPlansHandler → handleQuery | No body required; handler ignores body | workout_plans |
| QUERY /api/exercise | exercises.ExercisesHandler → handleQuery | id OR muscle_group, lastId≥0, steps 1–100 (default 50) | exercises |
| QUERY /api/workout/days | workoutDays.WorkoutDaysHandler → handleQuery | optional id (0 = list) | workout_days |
| QUERY /api/workout/day/exercises | workoutDayExercises.WorkoutDayExercisesHandler → handleQuery | optional id OR workout_day_id | workout_day_exercises, workout_days |
| POST /api/logs/weight | weightlogs.WeightLogsHandler → handlePost | weight, nonempty note ≤4000 bytes; date generated by server | weight_logs |
| QUERY /api/logs/weight | weightlogs.WeightLogsHandler → handleQuery | optional id, before≥0, limit 1–100 (default 50) | weight_logs |
| POST /api/logs/workout | workoutLogs.WorkoutLogsHandler → handlePost | workout_day_id, duration_minutes, optional note; date generated by server | workout_days, workout_logs |
| QUERY /api/logs/workout | workoutLogs.WorkoutLogsHandler → handleQuery | id OR workout_day_id; before, limit | workout_logs, workout_days |
| POST /api/logs/exercise | exerciseLogs.ExerciseLogsHandler → handlePost | workout_log_id, exercise_id, set_number, reps, weight | workout_logs, exercises, exercise_logs |
| QUERY /api/logs/exercise | exerciseLogs.ExerciseLogsHandler → handleQuery | id OR workout_log_id; before, limit | exercise_logs, workout_logs |
| POST /api/chat | chatBot.ChatBotHandler → handlePost | message: nonblank, ≤2000 Unicode characters | users lock; chat_messages; bounded fitness snapshot across 8 sections |
| QUERY /api/chat | chatBot.ChatBotHandler → handleQuery | limit 1–100 (default 50), before≥0 | chat_messages |

### Executed functional and security matrix

The primary matrix made **380 requests with zero unexpected statuses** against its assertions. Follow-up exploratory probes deliberately targeted defects not covered by those assertions; “zero mismatches” is not a clean bill of health.

- All 16 protected business operations: missing cookie, malformed short cookie and unknown 64-character cookie → 401. Profile also exercised expired, User-Agent-revoked, and logged-out cookies → 401.
- All 20 business operations: DELETE → 405, untrusted Origin → 403. Allowed-origin OPTIONS was repeated for each method/path pair, covering all 15 paths. GET/PUT/PATCH were additionally rejected on profile, workout days, weight logs and chat.
- All 17 body-parsing operations: empty input, malformed JSON, null object, array root, unknown field and trailing JSON → 400; text/plain → 415; >32-KiB object → 413. Authentication pacing avoided confusing 429 with validation results.
- Six ID-query operations: negative, incorrect-type and overflowing IDs → 400; nonexistent positive ID → 404. Zero/default list behavior was exercised by valid list calls. Optional scalar null semantics were not exhaustively tested.
- User B could not read User A’s workout day, scheduled exercise, weight/workout/exercise log, or lists filtered by A’s parent IDs: 403. B could not create a workout/exercise log under A’s parent or log A out: 403. PUT/PATCH/DELETE offer no business mutation handlers. No admin route exists.
- Weight negative/zero/excess precision/blank note/long note/wrong type/ownership injection/custom invalid-date field → 400. Dates are server-generated, so no valid user-date API exists. Profile invalid age/gender/body fat/training days/place/null weight/goal/type → 400.
- Login SQL metacharacters returned 400; catalog muscle-group SQL metacharacters returned an empty 200 list. Stored script/SQL-shaped note text remained JSON data; browser rendering/XSS execution was not tested.
- Successful login, registration, verification, delayed resend, logout, all queries and all write routes were exercised. Login cookie attributes were observed; logout expires the cookie and deletes the session. Single-session replacement and soft-deleted-user handling were additionally probed in final checks.
- Provider-failure chat returned 502 with an explicit saved-message notice. From 29 preexisting user messages, five concurrent sends yielded one 200 and four 429, leaving exactly 30 user messages.

## Functional Problems

Confirmed: macro totals exceed the advertised calorie target (BUG-001); 405 responses omit Allow (BUG-002); authentication/CORS/throttle errors return text while handler errors return JSON (BUG-003); startup overwrites an existing nonblank catalog video URL (BUG-004). These are separate from expected capacity/rate-limit rejections.

Warnings: identical exercise sets can be recorded twice; soft-deleted workout plans do not hide their children in workout-day queries. No API supports deleting plans, so the latter was exercised through a controlled temporary-database state change.

## Security Findings

| ID | Severity | Route | Problem | Recommendation |
| -- | -------- | ----- | ------- | -------------- |
| SEC-001 | High | POST /api/register, /api/resend | Live verification codes are printed to logs; observed during local SMTP flow | Remove secret logging; restrict/redact existing logs and expire exposed pending codes |
| SEC-002 | Low | POST /api/login; registration disclosure also noted | Invalid-password response timing exposes username existence | Perform comparable bcrypt work for unknown users; review explicit registration enumeration policy |
| SEC-003 | Low | Session storage / optional snapshot | Source stores reusable session tokens directly; optional SQLite snapshot copies them and password hashes | Store token digests; protect or exclude credential/session snapshot material |

SEC-001 and SEC-002 were confirmed at runtime. SEC-003 is a code-review defense-in-depth finding, not a demonstrated remote exploit. No actual secret values appear in this report.

## Database Findings

- Duplicate username was rejected with MySQL 1062. Invalid weight-log user reference was rejected with 1452. An exercise log with nonexistent exercise_id and a workout day with nonexistent user_id were **accepted by SQL** inside transactions that were immediately rolled back. Relevant FK constraints are absent. API validation remains a separate protection; no HTTP bypass was shown.
- Eight simultaneous profile POSTs yielded one 201 and seven 409; persisted counts: one profile, one nutrition plan, one workout plan, seven days. The user-row lock serialized creation correctly.
- Temporarily marking required catalog exercises unavailable made profile generation fail; all four profile/plan/day table counts stayed zero. Restoring the catalog allowed retry success. This verifies rollback for this injected failure, not every possible database failure.
- Duplicate identical exercise-set POSTs both returned 200 and left two matching rows. Decide whether retries need an idempotency key or `(workout_log_id, exercise_id, set_number)` uniqueness.
- Queries are parameterized; identifier concatenation found in migrations/snapshot routines uses internal fixed lists. Active query loops close rows and check rows.Err. Transactions use deferred rollback. No connection leak was demonstrated.
- Runtime indexes cover username/session uniqueness, catalog grouping/generation, log pagination and chat quota/history. Redundant simple/composite indexes may add write cost; no removal was tested.
- EXPLAIN ANALYZE showed a table scan for catalog seed name lookup and sorts for all-exercise-log history, workout-day FIELD ordering and chat-context weight history. These plans were fast on the small test histories; they are scaling observations, not measured slow-query incidents.
- Workout days and scheduled exercise lists have no LIMIT. Profile creation runs per-day/per-exercise lookup/insert loops within one transaction. Chat gathers eight sequential bounded SQL sections before quota insertion. No unbounded user-controlled O(n²) request loop was identified; catalog startup does repeated unindexed name scans.
- Most SQL hardcodes `fitness_app`, while session/profile fragments and migration metadata use MYSQL_DATABASE. A different configured schema is not consistently supported (code-review observation; alternative-schema startup was not tested).

### Measured query plans and database counters

These are final single EXPLAIN ANALYZE executions against the isolated database, not averaged benchmarks. Per-user histories remained small despite the overall fixture volume.

| Query | Root iterator actual time (ms) | Rows | Plan observation |
| --- | --- | ---: | --- |
| Weight history page | 0.0192..0.0271 | 2 | User index; reverse order |
| Exercise history across workouts | 0.0683..0.085 | 3 | Indexed nested-loop join plus sort |
| Workout days | 0.0301..0.0306 | 7 | User index plus FIELD sort |
| Catalog startup name lookup | 0.0173..0.0174 | 1 | Table scan below LIMIT |
| Chat weight-history context | 0.033..0.0334 | 2 | User index plus date/id sort |

Final MySQL cumulative counters over this isolated server lifetime: Innodb_row_lock_time=174, Innodb_row_lock_waits=15, Max_used_connections=26, Slow_queries=0, Threads_connected=2. The 15 row-lock waits totaled 174 ms across deliberate concurrency and other test activity; these counters do not identify individual requests. Max_used_connections includes the monitoring/admin connection. Slow_queries=0 means no queries crossed the server’s configured slow threshold; it does not prove all queries meet application latency targets. No forced pool exhaustion or database disconnection was performed.

## Go / Race Detector Results

| Command | Result | Meaning |
| --- | --- | --- |
| `go test ./...` | Exit 0; all 21 packages report `[no test files]` | Packages compile; no behavioral test suite exists |
| `go test -race ./...` | Exit 0; all 21 packages report `[no test files]` | No executed test workload; cannot conclude race freedom |
| `go vet ./...` | Exit 0; no diagnostics | Static vet checks clean |
| staticcheck | NOT RUN | Not installed; not installed for this task |
| `go build` | Exit 0 | Unchanged backend built and ran |

Manual review: pending-user, limiter and metrics maps use mutexes; cleanup goroutines stop on context cancellation; no handler log.Fatal was found. The random-token helper panics only on entropy-source failure; middleware re-panics for net/http recovery. Response encoder/write errors are ignored after responses start, and several AuthMW errors are ignored in handlers because the wrapper has already authenticated them. Unused/background generation helpers and startup seed/snapshot routines use background/no request contexts; active profile generation uses the request transaction/context. HTTP/SMTP/database timeouts are present. Metrics accumulation exists but the actual logger/db-stat emission is commented out, so runtime goroutines and application DB-pool wait counters could not be observed without changing code.

# Load Test Results

Eight-second target stages, each followed immediately by the next; measured duration includes request completion, final think time and monitor completion (see raw JSON). Each virtual user owns a separate valid session, sends one request at a time, then waits 250 ms. Concurrency means active virtual users, not continuously in-flight requests. Ten QUERY routes are cycled: profile, nutrition plan, workout plan, exercise list, workout days, scheduled exercises, weight/workout/exercise logs and chat history. **Login/registration are not part of this read-heavy ramp.**

All latency figures are milliseconds and include failures. Error = non-2xx or transport failure. RPS includes rejected requests; successful RPS is reported separately below. Nearest-rank percentiles are computed from individual client-observed durations. Throughput is decoded response-body bytes/s, not wire throughput. Samples every approximately 0.5 seconds measure Go process CPU/RSS; CPU 100% means one core. Database connection samples are server-wide and include the monitoring connection, not exact Go pool statistics. Goroutines were not exposed or inferred.

| Users | Requests | RPS | Avg | p50 | p95 | p99 | Error % |
| ----: | -------: | --: | --: | --: | --: | --: | ------: |
| 10 | 310 | 37.11 | 2.24 | 2.16 | 3.30 | 3.73 | 0.00 |
| 25 | 775 | 92.73 | 3.65 | 3.55 | 5.44 | 6.35 | 0.00 |
| 50 | 1550 | 184.61 | 5.39 | 4.88 | 9.33 | 17.51 | 0.00 |
| 100 | 3100 | 371.37 | 5.72 | 4.71 | 12.14 | 31.62 | 0.00 |
| 250 | 7750 | 928.27 | 6.00 | 4.61 | 16.06 | 31.61 | 0.65 |
| 500 | 15500 | 1854.03 | 6.61 | 4.28 | 19.89 | 46.65 | 0.60 |
| 1000 | 28233 | 3420.40 | 17.67 | 9.38 | 61.64 | 118.23 | 1.42 |

### Status, throughput and resource detail

| Users | Duration s | 2xx | Failed | Successful RPS | p90 ms | Min / max ms | Body bytes/s | Mean CPU % | Peak RSS MiB | Peak DB connections | Status counts |
| ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |
| 10 | 8.35 | 310 | 0 | 37.11 | 2.95 | 1.12 / 4.29 | 83446 | 1.55 | 23.37 | 11 | {'200': 310} |
| 25 | 8.36 | 775 | 0 | 92.73 | 4.93 | 0.83 / 24.54 | 209514 | 4.29 | 24.09 | 11 | {'200': 775} |
| 50 | 8.40 | 1550 | 0 | 184.61 | 8.35 | 0.76 / 20.37 | 416822 | 6.44 | 24.25 | 11 | {'200': 1550} |
| 100 | 8.35 | 3100 | 0 | 371.37 | 9.89 | 0.71 / 34.92 | 839312 | 11.27 | 24.97 | 11 | {'200': 3100} |
| 250 | 8.35 | 7700 | 50 | 922.28 | 10.82 | 0.50 / 42.89 | 2093314 | 24.44 | 30.18 | 11 | {'200': 7700, '503': 50} |
| 500 | 8.36 | 15407 | 93 | 1842.90 | 12.98 | 0.51 / 57.94 | 4182173 | 47.14 | 38.77 | 11 | {'200': 15407, '503': 93} |
| 1000 | 8.25 | 27833 | 400 | 3371.94 | 45.17 | 0.49 / 142.76 | 7663620 | 85.65 | 53.82 | 11 | {'200': 27833, '503': 400} |

# Load Test Charts

All seven images use the actual ramp measurements in [performance.json](test-results/performance.json). No interpolation or synthetic benchmark numbers were used.

![Concurrent Users vs RPS](test-results/charts/users-vs-rps.png)

![Concurrent Users vs Average Latency](test-results/charts/users-vs-average-latency.png)

![Concurrent Users vs p95](test-results/charts/users-vs-p95.png)

![Concurrent Users vs p99](test-results/charts/users-vs-p99.png)

![Concurrent Users vs Error Rate](test-results/charts/users-vs-errors.png)

![CPU vs Concurrent Users](test-results/charts/users-vs-cpu.png)

![Memory vs Concurrent Users](test-results/charts/users-vs-memory.png)

## Per-Route Performance

25 virtual users per route, five-second target runs, 250-ms think time. Fixed source IP for the login benchmark intentionally exercises the existing public limiter; its throughput largely measures rejection, not password-verification capacity. Local-stub chat POST is explicitly separate from real AI performance. That final POST benchmark ran concurrently with the ten-user journey below; its tail latency includes that competing login/read/write load. The earlier per-route QUERY and weight-write benchmarks ran separately.

| Route | RPS | Avg | p95 | p99 | Errors |
| ----- | --: | --: | --: | --: | -----: |
| QUERY /api/profile | 95.28 | 3.56 | 5.33 | 6.10 | 0/500 (0.00%) |
| QUERY /api/plan | 90.78 | 3.88 | 6.37 | 7.17 | 0/477 (0.00%) |
| QUERY /api/workout/plan | 90.35 | 3.67 | 5.95 | 6.70 | 0/475 (0.00%) |
| QUERY /api/exercise | 95.34 | 4.48 | 6.96 | 16.04 | 0/500 (0.00%) |
| QUERY /api/workout/days | 95.53 | 3.54 | 6.00 | 6.75 | 0/500 (0.00%) |
| QUERY /api/workout/day/exercises | 95.53 | 3.70 | 5.56 | 6.11 | 0/500 (0.00%) |
| QUERY /api/logs/weight | 95.39 | 3.55 | 5.84 | 6.76 | 0/500 (0.00%) |
| QUERY /api/logs/workout | 95.51 | 3.53 | 5.57 | 6.07 | 0/500 (0.00%) |
| QUERY /api/logs/exercise | 95.54 | 3.69 | 5.82 | 6.53 | 0/500 (0.00%) |
| QUERY /api/chat | 95.53 | 3.39 | 5.69 | 7.17 | 0/500 (0.00%) |
| POST /api/logs/weight | 91.03 | 10.64 | 14.20 | 15.25 | 0/475 (0.00%) |
| POST /api/login | 93.40 | 6.80 | 3.53 | 210.10 | 478/490 (97.55%) |
| POST /api/chat (local provider) | 81.34 | 49.47 | 478.50 | 498.15 | 0/425 (0.00%) |

Slowest non-login per-route p95: **chat-post-local**, 478.50 ms. This is one short run and includes client effects. Profile creation additionally had eight simultaneous attempts (one successful creation and seven conflicts), not a standalone sustained create benchmark. The chat POST result is not directly comparable with the isolated QUERY runs because of the concurrent journey. No session-validation-only route exists; protected-route results include SQL session validation. No users/search/messages/groups/posts routes exist beyond the listed catalog/chat functionality.

### Real user journey

Ten concurrent clients, each bound to a distinct loopback source address to represent independent IPs, performed two cycles of login → profile → exercise list → create weight log → read weight logs → logout. Every request used a real application-issued cookie; 300-ms think time between steps. This is local traffic only. It overlapped the 25-user local-provider chat POST benchmark; neither result should be interpreted as isolated endpoint latency.

**120 requests in 4.64 s; 25.87 RPS; status counts {'200': 120}; average request 80.26 ms; p95 488.79 ms; mean six-step journey 2286.20 ms including think time.** This validates a small mixed read/write workflow, not 1,000 simultaneous logins.

## Spike Test Results

Direct sequence: 10 → 100 → 500 → 10 users, five-second target per stage, same mixed QUERY traffic and 250-ms think time; no reset between stages.

| Users | Requests | RPS | Avg | p50 | p95 | p99 | Error % |
| ----: | -------: | --: | --: | --: | --: | --: | ------: |
| 10 | 200 | 38.22 | 2.12 | 2.07 | 2.96 | 3.38 | 0.00 |
| 100 | 2000 | 381.27 | 5.59 | 5.08 | 10.67 | 13.24 | 0.00 |
| 500 | 9354 | 1783.08 | 10.60 | 3.88 | 56.10 | 80.61 | 0.00 |
| 10 | 200 | 38.24 | 2.06 | 1.97 | 3.01 | 3.32 | 0.00 |

| Users | Status counts |
| ---: | --- |
| 10 | {'200': 200} |
| 100 | {'200': 2000} |
| 500 | {'200': 9354} |
| 10 | {'200': 200} |

Recovery stage: 0.00% errors, p95 3.01 ms, versus initial p95 2.96 ms. No process crash occurred. Rejections are visible in the status counts; do not equate fast rejection with successful capacity.

## Stress Test Results

The ramp reached **1,000 users** with bounded admission enabled. Highest zero-error ramp stage with p95 below 250 ms: **100 users**. First stage with rejected requests or p95 above that threshold: **250 users**. This operational definition is deliberately narrower than “server remained alive”; it is not a production SLO.

At the first affected stage, errors were 0.65%, statuses {'200': 7700, '503': 50}, and p95 16.06 ms. Maximum total and successful RPS are distinguished in the executive summary and chart. The host remained responsive; the planned ramp stopped at 1,000 instead of seeking a crash. CPU/RSS and available-host-memory checks did not trigger the safety cutoff (less than 2 GiB available host RAM or Go RSS above 1 GiB). There was no test of absolute saturation beyond these caps.

## Soak Test Results

**Target 60 seconds; actual measured 60.16 seconds**, 50 users cycling the ten QUERY routes. 11500 requests, 191.15 RPS, 0.00% errors, p95 8.35 ms, statuses {'200': 11500}. Peak sampled Go RSS 53.71 MiB, mean CPU 6.73%, peak server-wide DB connections 11.

Sampled RSS was 53.68 MiB at the start and 53.71 MiB at the end (range 53.68–53.71 MiB). This short window showed little RSS change. A one-minute observation cannot establish absence of memory, goroutine or connection leaks. There is no goroutine count or Go pool wait telemetry because no endpoint exposes it and log emission is disabled. Full sampled CPU/RSS/connection time series is retained in performance.json; no latency time-series trend was collected, so gradual latency degradation cannot be quantified.

## Bugs Found

### BUG-001 — Calorie target and macro totals disagree

Severity: Medium. Route: POST /api/profile, observed through QUERY /api/plan.

Description: `CalculateMacros` fixes protein and fat first and clamps remaining carbohydrate calories to zero, without ensuring the first two fit the total.

Expected: macro energy and target agree within rounding, or the incompatible profile is rejected.

Actual: accepted fixture age=100, male, height=100, weight=80, body_fat="0", target_weight=75, weight_loss, sedentary, training_days=0, gym created **716 daily calories, 160 g protein, 0 g carbs, 70 g fat = 1,270 macro calories**. All fields pass current validators. This is a consistency finding, not dietary advice.

Reproduction: create a temporary verified user, POST that profile, inspect its plan fields or SQL row. Recommended Fix: validate derived energy consistency and adjust allocation or reject impossible combinations. Source: `backend/pkg/helpers/macros.go:8`, `backend/pkg/plans/createPlan.go`.

### BUG-002 — Missing method discovery header

Severity: Low. Route: all registered paths.

Expected: method-not-allowed responses identify allowed methods using Allow. Actual: DELETE was 405 across all business operations and additional GET/PUT/PATCH probes returned 405 with **no Allow header**.

Reproduction: authenticated DELETE /api/profile. Recommended Fix: set each handler’s allowed methods, including OPTIONS, when rejecting a method. Source: `backend/pkg/responses/responces.go:35`.

### BUG-003 — Inconsistent API error serialization

Severity: Low. Route: all middleware-wrapped paths.

Expected: a consistent machine-readable API error envelope. Actual: anonymous QUERY /api/profile returns 401 text/plain `Unauthorized`, while malformed authenticated bodies return application/json; 429/503/CORS failures also use plain text. This is an API consistency defect, not credential exposure.

Reproduction: compare a no-cookie protected request with an authenticated malformed JSON request. Recommended Fix: use the common JSON error writer in middleware.

### BUG-004 — Restart replaces existing catalog video URL

Severity: Medium. Route: startup, not an HTTP endpoint.

Expected: the seed function’s documented preservation of nonempty user-maintained details. Actual: an existing exercise’s temporary custom video URL was replaced with the catalog value on restart. Source UPDATE unconditionally assigns `video_url=?`, despite preserving nonblank instructions/equipment. The probe used only the disposable database.

Reproduction: change one seeded exercise video_url to a distinct valid local test value in the isolated DB, restart the unchanged backend, compare. Recommended Fix: define whether catalog URLs are authoritative; otherwise preserve nonblank values like other details. Source: `backend/pkg/database/exercises.go:123`.

### Additional data-integrity warnings

Two identical POST /api/logs/exercise requests create two sets. No idempotency or uniqueness policy exists. A soft-deleted workout plan’s days still appear in QUERY /api/workout/days because parent deletion is not joined/filtered. Define intended historical visibility and retry behavior before changing these semantics.

## Performance Problems

### PERF-001 — Measured admission rejection under bursty concurrency

**MEASURED PERFORMANCE ISSUE / CAPACITY LIMIT**, not an unexpected crash. The first rejecting ramp stage is 250 users; the ramp table provides counts, latency and status details. Fixed 100 in-flight API slots reject excess requests immediately, especially synchronized stage starts. Recommendation: tune capacity against pool/backend limits and implement client jitter/backoff; benchmark accepted throughput with production-like arrival rates before increasing limits.

### PERF-002 — Shared-IP login bottleneck

**MEASURED CONFIGURATION LIMIT.** The 25-client login benchmark uses one IP and reaches the shared public 2/s, burst-3 limiter, producing many 429s (and potentially admission 503s; exact counts in raw JSON). Recommendation: retain brute-force protection, but explicitly assess NAT users and trusted reverse-proxy address handling. Do not describe rejection RPS as successful login throughput.

### PERF-003 — Query and observability scaling concerns

**CODE REVIEW OBSERVATIONS, not established latency regressions.** Startup seeding repeats unindexed name lookups; chat performs eight sequential context queries; date-ordered context and cross-workout exercise history require sorts; schedule queries lack pagination; metrics reporting is commented out despite collection overhead. EXPLAIN plans confirm scans/sorts on small datasets but not production slowness. Recommendation: enable existing aggregate telemetry, then measure large per-user histories before adding indexes/batching/pagination. No synthetic “slow query” timings are claimed.

## Security Problems

### SEC-001 — Verification codes in server logs

Severity: High. Runtime-confirmed. `backend/pkg/auth/sendEmail.go:16` logs the raw six-digit verification token before SMTP submission. Anyone with suitable log access can obtain a still-live verification factor; registration/resend both call it. Safe reproduction: register against a local SMTP sink and inspect only whether a `token: [REDACTED]` log entry exists. Remove the log call; restrict access and retention of existing logs. No code values are retained here.

### SEC-002 — Username existence disclosure

Severity: Low. Runtime-confirmed small-sample timing difference. Five wrong-password attempts for an existing temporary username averaged **51.13 ms**; five for an absent username averaged **1.22 ms**, all 400. The code returns before bcrypt on sql.ErrNoRows. Registration also intentionally returns 409 when username/email already exists, so timing is not the only enumeration signal. Safe reproduction uses only synthetic accounts and paced requests. Mitigation: compare a fixed dummy hash for unknown users and decide on a consistent registration-disclosure policy; preserve throttling. Source: `backend/pkg/database/queries/userQueries.go:21`.

### SEC-003 — Reusable session material at rest

Severity: Low. Code-review observation. Sessions store the raw token, and optional SQLite SyncAll includes sessions and password hashes. This is not proof of unauthorized database/file access. Mitigation: hash high-entropy bearer tokens before storage and lookup, minimize snapshot credentials, and enforce restrictive filesystem/database permissions. Source: `backend/pkg/database/queries/tokenQueries.go`, `backend/pkg/database/sync.go`.

## Recommended Improvements

### Critical

No confirmed critical-severity finding in the executed scope.

### High Priority

Remove verification-code logging. Add and run an actual regression suite in a separately authorized development task; this audit intentionally created no permanent tests. Preserve the demonstrated ownership checks, atomic profile transaction and atomic chat quota when making future changes.

### Medium Priority

Fix macro/energy consistency; resolve catalog overwrite semantics; add missing reference constraints after validating existing data; define duplicate-set retry behavior and deleted-plan child visibility. Enable aggregate metrics and investigate admission rejection with realistic production traffic before raising caps.

### Low Priority

Normalize API error serialization and Allow headers; reduce login enumeration signals; protect session material at rest. Review hardcoded schema names and redundant/missing query indexes using larger realistic histories. Exercise real external-provider and reverse-proxy integrations separately with explicit service budgets.

## Verification and Cleanup

- Every source registration and dispatched method appears in this report; all 15 paths, 20 business operations and 15 OPTIONS operations were called directly.
- Every PASS is backed by an executed request. Provider substitutions and untested scenarios are explicitly identified. No WebSocket results section is present because no WebSocket server route exists.
- Load numbers and all seven PNGs derive from actual measured stages. All referenced chart files were checked to exist.
- Go/dependency/source files match the initial SHA-256 manifest; original git worktree was clean. No permanent testing source files or utilities were created.
- Temporary processes, local providers, scripts, credentials, logs, Python environment and the isolated MySQL container/volume were removed after final checks. No preexisting database was modified.
- The unchanged backend successfully restarted, seeded the existing isolated catalog, and served an authenticated query in the final startup probe. It was then gracefully stopped as part of cleanup; no production service was stopped or replaced.

Final coverage accounting: **35 discovered / 35 tested; 28 passed / 3 failed / 4 warnings** (20 business operations + 15 OPTIONS). **3 security findings**, including one code-review-only item.

