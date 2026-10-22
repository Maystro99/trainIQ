# TrainIQ backend API

This reference describes the current implementation in [routes.go](pkg/httpx/routes.go), the handlers, validators, database queries, and [JSON models](pkg/global/structs.go). Examples show the actual response keys and types; IDs, timestamps, exercise selections, and AI text are illustrative. Replace example IDs with IDs returned by your own account.

## Contents

- [Run locally](#run-locally)
- [Calling the API](#calling-the-api)
- [Route index](#route-index)
- [Authentication](#authentication)
- [Profile](#profile)
- [Nutrition plan](#nutrition-plan)
- [Workout plan](#workout-plan)
- [Workout days](#workout-days)
- [Scheduled exercises](#scheduled-exercises)
- [Exercise catalog](#exercise-catalog)
- [Weight logs](#weight-logs)
- [Workout logs](#workout-logs)
- [Exercise logs](#exercise-logs)
- [Chat](#chat)
- [Errors](#errors)
- [Typical client workflow](#typical-client-workflow)

## Run locally

Requirements: Go 1.26.1 (as declared in `go.mod`), a C compiler/CGO for the SQLite driver, and MySQL 8. Docker Compose can start MySQL and Adminer.

Create `backend/.env` with your own values:

```dotenv
SERVER_PORT=9090
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_DATABASE=fitness_app
MYSQL_USER=fitness_user
MYSQL_PASSWORD=replace_with_database_password
MYSQL_ROOT_PASSWORD=replace_with_root_password
ADMINER_PORT=8080
SMTP_FROM=your_email@example.com
SMTP_PASSWORD=replace_with_smtp_password
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
CORS_ALLOWED_ORIGINS=http://localhost:8081,http://localhost:5173
APP_ENV=development
COOKIE_SECURE=false
SQLITE_SNAPSHOT=false
OPENAI_API_KEY=replace_with_api_key_if_using_chat
```

The schema and all queries use `MYSQL_DATABASE`; `fitness_app` is the example name, not a hardcoded requirement. The database must exist before the application connects; Compose creates it. The configured database user needs table creation, ALTER/INDEX/REFERENCES migration permissions, and normal application read/write permissions.

From the repository root:

```sh
cd backend
docker compose up -d
# Wait for MySQL to accept connections before starting Go.
go mod download
go run .
```

Startup initializes and migrates MySQL, then seeds/repairs the exercise catalog. Nonblank custom catalog video URLs are preserved; only missing/blank URLs are filled. API reads and writes use MySQL. Set `SQLITE_SNAPSHOT=true` only if you need an optional startup copy in `data/cache.db`; it is not a live API fallback. Keep the source SQL files available when running the server. Snapshot files use mode 0600 (new data directories use 0700). Snapshots exclude sessions and redact password hashes, including sanitizing and compacting an existing snapshot before refresh. Previously copied backups are not rewritten.

Existing databases are upgraded automatically with unique usernames, unique session users/tokens, binary session-token comparison, and query indexes. If legacy duplicate usernames exist, startup stops with an actionable error rather than renaming or deleting accounts. Resolve those duplicates before restarting. Older duplicate session rows are removed, retaining the latest session.

### Upgrading session storage and data integrity

Stop all old application instances before the first start of this version; do not mix old raw-token writers with the new digest-based readers. Startup converts existing session tokens to SHA-256 digests exactly once, preserving cookie validity and the original 24-hour expiry. Subsequent logins write only digests. A database digest cannot be used as the cookie. Rolling back to the old binary requires deliberate session invalidation and reauthentication; hashes cannot be reversed.

New foreign keys validate `exercise_logs.exercise_id` and `workout_days.user_id`. If legacy orphan references exist, startup stops with the affected table/column and count; it does not delete or rewrite that history. Repair those references explicitly before restarting. Existing duplicate exercise-set rows are preserved; new API requests serialize on the parent workout log and prevent further duplicates. The added indexes cover catalog name lookups, logical exercise sets, and date-ordered weight/workout history.

Every 30 seconds and on graceful shutdown, `api_metrics` JSON logs report aggregate route status/latency counts, goroutines, database connections and pool wait deltas. Cookies, verification codes, user IDs and request bodies are not included. Admission caps remain configurable with `API_MAX_IN_FLIGHT`, `AUTH_MAX_IN_FLIGHT` and `CHAT_MAX_IN_FLIGHT`; increasing them is not automatically a capacity improvement.

Set `CORS_ALLOWED_ORIGINS` to a comma-separated list of exact frontend origins. Defaults are `http://localhost:8081`, `http://localhost:5173`, and `http://localhost:5137`. Browser requests from other origins return 403. Native requests without Origin remain supported. Set `APP_ENV=production` or `COOKIE_SECURE=true` behind HTTPS; the backend does not trust arbitrary forwarded-protocol headers. MySQL connections and generated log dates use UTC.

`SERVER_PORT` defaults to `9090`. SMTP host/port default to `smtp.gmail.com:587`; `SMTP_FROM` and `SMTP_PASSWORD` are needed for registration/resending. Chat reads `OPENAI_API` first, then `OPENAI_API_KEY`; missing both affects chat POST only.

## Updating an existing client

- Verification codes now contain **six digits**; sessions expire after 24 hours.
- Send one JSON object with `Content-Type: application/json`. Unknown fields and extra values are rejected; decoded bodies are capped at 32 KiB.
- Log lists now return at most 50 rows by default (maximum 100). Send `limit` and the last returned `ID` as `before` to load more; exercise logs are now ordered by ID descending.
- Catalog `lastId` is now an exclusive cursor: start at 0 and reuse the last returned ID for the next page.
- Configure your browser origin using `CORS_ALLOWED_ORIGINS`, and enable Secure cookies in HTTPS deployments.
- Duplicate resources return 409; invalid numeric/storage input returns 400; transient database failures return 503. Clients should retry service failures rather than discarding a valid session.

## Calling the API

Base URL: `http://localhost:9090`.

- Send JSON bodies with `Content-Type: application/json`.
- Read endpoints use the literal HTTP method **`QUERY`**, not `GET`. Filters belong in the JSON body, not URL query parameters. In Postman, enter `QUERY` as a custom method and select a raw JSON body.
- Unless an endpoint says its body is ignored, send at least `{}` for a read. An empty body fails JSON decoding.
- Protected routes require the `session` cookie issued by login. Bearer tokens are not implemented.
- Preserve the same `User-Agent` used at login. A different agent invalidates and deletes the session. Logging in again replaces the user's existing session token.
- Login sets an HttpOnly, SameSite=Lax cookie for `/` with a 24-hour lifetime. Authentication enforces the same expiry and rejects deleted sessions/users. Cookies are Secure for direct TLS, `APP_ENV=production`, or `COOKIE_SECURE=true`.
- Browser clients need `credentials: "include"`. Cross-origin calls must also satisfy browser cookie rules; `credentials` does not override SameSite restrictions. CORS allows credentials only for configured origins.
- Protected routes allow 5 requests/second per user with a burst of 12, accommodating parallel dashboard requests. Public auth routes share a stricter 2 requests/second per IP with a burst of 3. Throttled responses include `Retry-After`; chat also has its own hourly quota. These limits are per server process.
- Concurrency limits default to 100 regular requests, 16 public-auth requests, and 32 chat POST requests. Saturated groups return `503` with `Retry-After: 1`. Regular requests have a 5-second context deadline, public auth 15 seconds, and chat POST 65 seconds. Use the aggregate metrics to tune the limits; the [original load-test report](../README_TEST_RESULTS.md) documents the pre-fix benchmark and subsequent verification.
- Every registered route accepts `OPTIONS` from an allowed origin (or without Origin) and returns **204 with no body**, before authentication or throttling. Untrusted origins return 403. Other unsupported methods return 405 with the route-specific `Allow` header after middleware checks. Only POST, QUERY, and OPTIONS are advertised in CORS.

Example login and authenticated read using a cookie jar:

```sh
curl -i -c cookies.txt -A 'TrainIQ-client' \
  -H 'Content-Type: application/json' \
  -d '{"username":"alex","password":"StrongPass1!"}' \
  http://localhost:9090/api/login

curl -X QUERY -b cookies.txt -A 'TrainIQ-client' \
  -H 'Content-Type: application/json' -d '{}' \
  http://localhost:9090/api/profile
```

Browser example (after login in the same browser):

```js
const response = await fetch('http://localhost:9090/api/workout/days', {
  method: 'QUERY',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({}),
});
const isJSON = response.headers.get('content-type')?.includes('application/json');
const result = isJSON ? await response.json() : await response.text();
if (!response.ok) throw new Error(typeof result === 'string' ? result : JSON.stringify(result));
console.log(result.WorkoutDays);
```

### JSON conventions

Response envelopes are case-sensitive: `Profile`, `Plan`, `WorkoutPlans`, etc. Most returned models use PascalCase fields such as `UserID` and `TimeStamp`. Profile mixes PascalCase metadata with snake_case profile fields; chat uses lowercase fields. The nutrition response deliberately retains the code's spelling **`Protien`**.

JSON numbers represent IDs, counts, measurements, and macros. Body fat, rep ranges, and cardio minute ranges are strings. Height is in centimeters; body/load weight is in kilograms; macros are grams/day and calories are kcal/day.

`TimeStamp` and `Updated` are database-derived strings, not Unix numbers. Chat's `created_at` is an RFC 3339 timestamp. Date columns such as `LogDate`/`CompletedDate` are currently scanned through the MySQL driver with `parseTime=true`, so they can appear as RFC 3339 midnight strings rather than bare `YYYY-MM-DD`. Database timestamp values are returned in UTC, independent of the host timezone.

List queries return an array (including `[]` when empty). Single-record queries return an object, or 404 if absent. All handlers that decode bodies require `Content-Type: application/json`, exactly one JSON object, and at most 32 KiB. Unknown fields, JSON null/arrays, and trailing values are rejected with 400; oversized bodies return 413 and unsupported content types return 415. The three profile/plan read handlers ignore their bodies.

## Route index

All routes except the first four require a session cookie. The listed methods exclude the shared `OPTIONS` behavior.

| Route | Methods | Response envelope | Purpose |
| --- | --- | --- | --- |
| `/api/register` | POST | `Register` | Begin email verification |
| `/api/verify` | POST | `Verify` | Create verified account |
| `/api/resend` | POST | `Resend` | Send a replacement code |
| `/api/login` | POST | `Login` | Start session |
| `/api/logout` | POST | `Logout` | End session |
| `/api/profile` | POST, QUERY | `Profile` | Create/read profile |
| `/api/plan` | QUERY | `Plan` | Read nutrition plan |
| `/api/workout/plan` | QUERY | `WorkoutPlans` | Read workout plan |
| `/api/workout/days` | QUERY | `WorkoutDays` | Read weekly schedule |
| `/api/workout/day/exercises` | QUERY | `WorkoutDayExercises` | Read scheduled exercises |
| `/api/exercise` | QUERY | `Exercises` | Read exercise catalog |
| `/api/logs/weight` | POST, QUERY | `WeightLogs` | Record/read body weight |
| `/api/logs/workout` | POST, QUERY | `WorkoutLogs` | Record/read completed workouts |
| `/api/logs/exercise` | POST, QUERY | `ExerciseLogs` | Record/read completed sets |
| `/api/chat` | POST, QUERY | `Chatbot` | Send message/read history |

## Authentication

### POST /api/register

Public. Request:

```json
{"username":"alex","email":"alex@example.com","password":"StrongPass1!"}
```

All three fields are required strings. Username must contain only Unicode letters and have a UTF-8 byte length of 3–20 (no spaces, digits, or underscores). Email must match the backend email pattern. Password must have at least 8 bytes and include uppercase, lowercase, a digit, and punctuation/symbol. Passwords must be 8–72 UTF-8 bytes; longer passwords are rejected before sending a code. Username and email must not already exist; they are stored lowercase after verification.

**200:**

```json
{"Register":"Operation Completed Successfully"}
```

This sends a cryptographically generated six-digit email code and stores a pending registration for 90 seconds. Pending passwords are bcrypt hashes, codes are hashed, and codes are never logged. Five incorrect verification attempts block further verification/resend for that registration; registering again after the cooldown starts a new attempt window. A cleanup worker removes expired idle registrations, and the pending map is bounded. It does not create an account or log in. Pending registrations are in memory and disappear on restart. Invalid fields return 400 `Invalid Request Input`; an existing username/email returns 409; email delivery failures return 500 `Internal Server Error`.

### POST /api/verify

Public. Use the emailed code as a string, preserving leading zeroes:

```json
{"email":"alex@example.com","token":"012345"}
```

**201:**

```json
{"Verify":"Created Successfully"}
```

Creates the account and removes its pending registration. A username/email claimed after registration returns 409, enforced by a database unique constraint. Login is still required. Email lookup is case-insensitive. Specific **400** responses:

```json
{"Verify":"No pending verification"}
```

```json
{"Verify":"Verification code expired"}
```

```json
{"Verify":"Invalid verification code"}
```

### POST /api/resend

Public. Request:

```json
{"email":"alex@example.com"}
```

**200:**

```json
{"Resend":"Operation Completed Successfully"}
```

Requires an existing pending registration. Wait at least 30 seconds after the last code was generated. Resending replaces the previous code and starts another 90-second expiry. An expired registration can be resent only while it remains in memory, has remaining attempts, and has not been removed by cleanup; otherwise register again.

**400:**

```json
{"Resend":"Please register again"}
```

**403:**

```json
{"Resend":"Wait 30 seconds to resend"}
```

SMTP failure returns 500 `Internal Server Error`; the previous code and expiry are retained. SMTP exchanges are time-bounded.

### POST /api/login

Public. Request (username, not email):

```json
{"username":"alex","password":"StrongPass1!"}
```

**200**, plus `Set-Cookie: session=...; Path=/; HttpOnly; SameSite=Lax`:

```json
{"Login":"Operation Completed Successfully"}
```

Username lookup is lowercased. Incorrect credentials and deleted users return **400**; database unavailability returns **503**:

```json
{"Login":"Invalid Request Input"}
```

No user ID or token is returned in the JSON body. A profile read exposes `Profile.UserID` once a profile exists; there is no `/me` route to get the user ID before profile creation.

### POST /api/logout

Protected. Request:

```json
{"userId":1}
```

`userId` must equal the session user ID. Use `UserID` from your profile response, not the profile's `ID`. A mismatch returns 403 `Forbidden Operation`.

**200**, with a cookie deletion header:

```json
{"Logout":"Operation Completed Successfully"}
```

## Profile

### POST /api/profile

Creates the current user's profile and generates a nutrition plan, workout plan, seven workout days, and scheduled exercises.

Request:

```json
{
  "age":25,
  "gender":"male",
  "height":175,
  "weight":80,
  "body_fat":"20%",
  "target_weight":72,
  "goal":"weight_loss",
  "activity_level":"moderate",
  "training_days":4,
  "place":"gym"
}
```

| Field | Type | Validation |
| --- | --- | --- |
| `age` | integer | 13–100 inclusive |
| `gender` | string | `male` or `female` |
| `height` | number | 0.01–999.99, at most two decimal places; centimeters |
| `weight` | number | 0.01–999.99, at most two decimal places; kilograms |
| `body_fat` | string | Numeric percentage from 0 inclusive to 100 exclusive; e.g. `"20"`, `"20%"`, `"0"` |
| `target_weight` | number | 0.01–999.99, at most two decimal places; kilograms |
| `goal` | string | `weight_loss` or `weight_gain` |
| `activity_level` | string | See training-day table below |
| `training_days` | integer | Must match activity level |
| `place` | string | `gym` or `home` |

Gender, goal, activity level, and place are trimmed and lowercased. Body fat must be a string even when it contains only a number. `"0"` selects the height/age/gender BMR formula. For sedentary users `training_days` may be omitted because its zero value is valid. Other listed fields are needed for valid input. The session determines the user; do not submit IDs or timestamps.

| Activity level | Accepted training days |
| --- | --- |
| `sedentary` | 0 |
| `light` | 1–2 |
| `moderate` | 3–5 |
| `heavy` | 6–7 |
| `athlete` | 7 |

**201:**

```json
{"Profile":"Created Successfully"}
```

Invalid input, non-finite body fat, unrepresentable measurements, and invalid derived nutrition targets return 400 before writes. A target too small for the calculated protein/fat allocation is rejected rather than storing inconsistent calorie and macro totals; accepted whole-gram macro totals differ from target by at most three calories from carbohydrate rounding. Existing plans are not rewritten automatically.

Only one complete profile per user is allowed; reposting returns 409. Profile, nutrition plan, workout plan, days, and exercises are created in one transaction. Any failure rolls back all of them. A legacy profile with no nutrition or workout plan can be repaired by reposting a valid profile; other existing profiles are not overwritten. There is no general profile update route.

### QUERY /api/profile

Request (body is ignored, so it may also be omitted):

```json
{}
```

**200:**

```json
{
  "Profile":{
    "ID":1,
    "UserID":1,
    "age":25,
    "gender":"male",
    "height":175,
    "weight":80,
    "body_fat":"20%",
    "target_weight":72,
    "goal":"weight_loss",
    "activity_level":"moderate",
    "training_days":4,
    "place":"gym",
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }
}
```

Returns only the session user's profile. No profile returns 404.

## Nutrition plan

### QUERY /api/plan

Request (body ignored):

```json
{}
```

**200**, illustrated for the profile above:

```json
{
  "Plan":{
    "ID":1,
    "UserID":1,
    "DailyCalories":2316,
    "Protien":128,
    "Carb":325,
    "Fat":56,
    "Status":"active",
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }
}
```

Generated during profile creation. The backend truncates TDEE to an integer, then subtracts 400 kcal for weight loss or adds 400 for weight gain. Protein and fat derive from lean body mass; carbs use the remaining calories. Targets are calculated from the submitted profile, not automatically updated by logging body weight. Missing plan returns 404. If multiple active rows exist, the newest non-deleted active plan is selected.

## Workout plan

### QUERY /api/workout/plan

Request (body ignored):

```json
{}
```

**200:**

```json
{
  "WorkoutPlans":{
    "ID":1,
    "UserID":1,
    "Type":"upper_lower",
    "Goal":"weight_loss",
    "Days":4,
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }
}
```

The plural envelope contains one object. Missing plan returns 404; the newest non-deleted row is selected.

| Training days | Generated `Type` |
| --- | --- |
| 0 | `cardio` (the generated schedule is all rest) |
| 1–3 | `full_body` |
| 4 | `upper_lower` |
| 5 | `upper_lower_ppl` |
| 6 | Randomly `push_pull_legs` or `pull_push_legs` |
| 7 | `bro_split` |

## Workout days

### QUERY /api/workout/days

All your days:

```json
{}
```

**200** (illustrative array showing one day; a newly generated plan has seven):

```json
{
  "WorkoutDays":[{
    "ID":1,
    "UserID":1,
    "WorkoutPlanID":1,
    "DayName":"Monday",
    "FocusArea":"upper",
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }]
}
```

One day, using its ID:

```json
{"id":1}
```

**200:**

```json
{
  "WorkoutDays":{
    "ID":1,
    "UserID":1,
    "WorkoutPlanID":1,
    "DayName":"Monday",
    "FocusArea":"upper",
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }
}
```

Omitted/zero `id` selects the list. A nonzero ID selects one record; missing records return 404 and another user's record returns 403. Negative IDs return 400.

Days belonging to deleted plans are excluded from both single and list reads. Their scheduled exercises are hidden and new workout logs cannot use those days; existing workout-log history remains readable. Days are ordered by plan ID, Monday–Sunday, then ID. Focus values generated by the backend include `rest`, `full_body`, `upper`, `lower`, `push`, `pull`, `legs`, `chest`, `back`, `shoulders`, `biceps`, `triceps`, and `core`. Training sessions are spread across the week starting Monday. Four days produce Monday upper, Tuesday lower, Thursday upper, Saturday lower, with rest on other days.

## Scheduled exercises

### QUERY /api/workout/day/exercises

All scheduled exercises belonging to your active days:

```json
{}
```

Or exercises for one owned day:

```json
{"workout_day_id":1}
```

**200** (both list forms; example subset):

```json
{
  "WorkoutDayExercises":[
    {"ID":1,"WorkoutDayID":1,"ExerciseID":26,"SetsCount":3,"RepsText":"8-12","RestSeconds":90,"ExerciseOrder":1,"Minutes":""},
    {"ID":6,"WorkoutDayID":1,"ExerciseID":201,"SetsCount":0,"RepsText":"","RestSeconds":0,"ExerciseOrder":6,"Minutes":"30-45"}
  ]
}
```

One scheduled-exercise row:

```json
{"id":1}
```

**200:**

```json
{
  "WorkoutDayExercises":{
    "ID":1,"WorkoutDayID":1,"ExerciseID":26,"SetsCount":3,
    "RepsText":"8-12","RestSeconds":90,"ExerciseOrder":1,"Minutes":""
  }
}
```

`id` refers to the scheduled row, not the catalog's exercise ID. Both selectors are optional nonnegative integers; do not send both nonzero. Negative IDs or both selectors return 400. Missing selected rows/days return 404, and another user's day returns 403. Lists sort by day ID, exercise order, then row ID; rest days return `[]`.

Generated strength rows use 3 sets, `8-12` reps, and 90 seconds rest. Cardio rows have zero/empty strength fields and `Minutes` of `30-45` for weight loss or `20-30` for weight gain. Exercise selection uses the profile's `place`. Fetch `/api/exercise` with `ExerciseID` to get names, instructions, equipment, and video links; those fields are not embedded here.

## Exercise catalog

### QUERY /api/exercise

Fetch one catalog entry:

```json
{"id":26}
```

**200:**

```json
{
  "Exercises":{
    "ID":26,
    "Name":"Barbell Bench Press",
    "MuscleGroup":"Chest",
    "Equipment":"Barbell, dumbbell, cable, or machine",
    "Difficulty":"Intermediate",
    "ExerciseType":"gym",
    "Instructions":"Perform the Barbell Bench Press with a controlled range of motion. Keep your core braced, avoid momentum, and stop if you feel joint pain.",
    "VideoURL":"https://www.youtube.com/watch?v=4Y2ZdHCOXok",
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }
}
```

Or fetch a muscle-group page:

```json
{"muscle_group":"Chest","lastId":1,"steps":10}
```

**200** (illustrative one-entry page):

```json
{
  "Exercises":[{
    "ID":26,
    "Name":"Barbell Bench Press",
    "MuscleGroup":"Chest",
    "Equipment":"Barbell, dumbbell, cable, or machine",
    "Difficulty":"Intermediate",
    "ExerciseType":"gym",
    "Instructions":"Perform the Barbell Bench Press with a controlled range of motion. Keep your core braced, avoid momentum, and stop if you feel joint pain.",
    "VideoURL":"https://www.youtube.com/watch?v=4Y2ZdHCOXok",
    "TimeStamp":"2026-09-23T10:00:00Z",
    "Updated":"2026-09-23T10:00:00Z"
  }]
}
```

A positive `id` selects one object. Negative IDs return 400 and a missing positive ID returns 404. For a list, supply a nonempty `muscle_group`; `lastId` defaults to 0 and must be nonnegative, and `steps` defaults to 50 and is bounded to 1–100 (0 also selects the default). Results are ordered by ID ascending and use an **exclusive** cursor (`id > lastId`). Use the last returned ID as the next `lastId`, with 0 for the first page. Empty results return `[]`.

## Weight logs

### POST /api/logs/weight

Request:

```json
{"weight":79.5,"note":"Morning weigh-in"}
```

`weight` is a required positive number in kg; `note` is a required nonempty string. Whitespace-only notes are rejected. Weight must be 0.01–999.99 kg with at most two fractional digits. Notes are trimmed, required, and limited to 4,000 bytes. The server assigns the current UTC date; clients cannot choose a date or user.

**200:**

```json
{"WeightLogs":"Operation Completed Successfully"}
```

Creates a new row, without returning its ID. Multiple entries per date are allowed. It does not update profile weight or recalculate plans.

### QUERY /api/logs/weight

All your logs:

```json
{}
```

**200**, newest ID first:

```json
{
  "WeightLogs":[{
    "ID":1,"UserID":1,"Weight":79.5,
    "LogDate":"2026-09-23T00:00:00Z","Note":"Morning weigh-in",
    "TimeStamp":"2026-09-23T10:00:00Z","Updated":"2026-09-23T10:00:00Z"
  }]
}
```

One log:

```json
{"id":1}
```

**200:**

```json
{
  "WeightLogs":{
    "ID":1,"UserID":1,"Weight":79.5,
    "LogDate":"2026-09-23T00:00:00Z","Note":"Morning weigh-in",
    "TimeStamp":"2026-09-23T10:00:00Z","Updated":"2026-09-23T10:00:00Z"
  }
}
```

Omitted/zero `id` selects the list. A nonzero ID selects one row: 404 if absent, 403 if owned by another user. Negative IDs return 400. Lists use `{"limit":50,"before":0}` by default; limit is 1–100 (omitted/zero selects 50), before is a nonnegative exclusive ID cursor. Rows are newest ID first. Use the last returned ID as `before` for the next page. An empty page marks the end; there is no date filter.

## Workout logs

### POST /api/logs/workout

Request:

```json
{"workout_day_id":1,"duration_minutes":45,"note":"Completed"}
```

`workout_day_id` is a required positive integer. `duration_minutes` must be 1–2147483647. `note` is an optional string (defaults to `""`), limited to 4,000 bytes. The day must exist and belong to the session user (404/403 otherwise). The server assigns today's UTC date.

**200:**

```json
{"WorkoutLogs":"Operation Completed Successfully"}
```

No created ID is returned. Query logs to obtain a `WorkoutLogs` row's `ID` before posting exercise sets. Multiple logs for one day/date are allowed; the handler does not prohibit logging a rest day.

### QUERY /api/logs/workout

All your logs:

```json
{}
```

Or filter by owned workout day:

```json
{"workout_day_id":1}
```

**200** (both list forms), newest ID first:

```json
{
  "WorkoutLogs":[{
    "ID":1,"UserID":1,"WorkoutDayID":1,
    "CompletedDate":"2026-09-23T00:00:00Z","DurationMinutes":45,"Note":"Completed",
    "TimeStamp":"2026-09-23T10:00:00Z","Updated":"2026-09-23T10:00:00Z"
  }]
}
```

One log:

```json
{"id":1}
```

**200:**

```json
{
  "WorkoutLogs":{
    "ID":1,"UserID":1,"WorkoutDayID":1,
    "CompletedDate":"2026-09-23T00:00:00Z","DurationMinutes":45,"Note":"Completed",
    "TimeStamp":"2026-09-23T10:00:00Z","Updated":"2026-09-23T10:00:00Z"
  }
}
```

Selectors must be nonnegative integers; supplying both nonzero returns 400. A missing selected log/day returns 404; another user's selected log/day returns 403. Lists use `{"limit":50,"before":0}` by default; limit is 1–100 (omitted/zero selects 50), before is a nonnegative exclusive ID cursor. Rows are newest ID first. Use the last returned ID as `before` for the next page. An empty page marks the end; there is no date filter.

## Exercise logs

### POST /api/logs/exercise

Request for one completed set:

```json
{"workout_log_id":1,"exercise_id":26,"set_number":1,"reps":12,"weight":20}
```

`workout_log_id`, `exercise_id`, `set_number`, and `reps` are required positive integers. `set_number` and `reps` cannot exceed 2147483647. `weight` is a number from 0 through 9999.99 kg with at most two fractional digits; omitted weight defaults to 0 (bodyweight). The workout log must exist and belong to the session user, and the exercise must exist in the catalog. Use the catalog `ExerciseID`, not a scheduled-exercise row ID.

**200:**

```json
{"ExerciseLogs":"Operation Completed Successfully"}
```

No created ID is returned. There is no check that the exercise was scheduled for this workout day. Retrying the same `(workout_log_id, exercise_id, set_number)` with identical reps/weight returns 200 without inserting another row, including concurrent requests. Different reps/weight for an existing set return 409 without overwriting history. Set numbers can repeat for different exercises. This behavior applies to API writes; existing duplicate history is preserved. Invalid numeric values return 400, missing references 404, and another user's workout log 403.

### QUERY /api/logs/exercise

All sets from your active workout logs:

```json
{}
```

Or filter by owned workout log:

```json
{"workout_log_id":1}
```

**200** (both list forms):

```json
{
  "ExerciseLogs":[{
    "ID":1,"WorkoutLogID":1,"ExerciseID":26,"SetNumber":1,"Reps":12,"Weight":20,
    "TimeStamp":"2026-09-23T10:00:00Z","Updated":"2026-09-23T10:00:00Z"
  }]
}
```

One set log:

```json
{"id":1}
```

**200:**

```json
{
  "ExerciseLogs":{
    "ID":1,"WorkoutLogID":1,"ExerciseID":26,"SetNumber":1,"Reps":12,"Weight":20,
    "TimeStamp":"2026-09-23T10:00:00Z","Updated":"2026-09-23T10:00:00Z"
  }
}
```

Selectors must be nonnegative integers; supplying both nonzero returns 400. Missing selected sets/workout logs return 404; another user's parent workout log returns 403. Ordering: set-log ID descending for stable cursor pagination. Lists use `limit` (default 50, maximum 100) and `before` (exclusive ID cursor, default 0), ordered by ID descending. Use the last returned ID to fetch the next page.

## Chat

### POST /api/chat

Request:

```json
{"message":"What exercises are in my plan today?","utc_offset_minutes":180}
```

`message` is a required string, trimmed before validation. It must contain visible text, have at most 2,000 Unicode code points, and contain no control characters except newline, carriage return, and tab. The request body is limited to 32 KiB. Unknown fields and extra JSON values return 400; oversized bodies return 413. Do not send user IDs, roles, profiles, or conversation history.

`utc_offset_minutes` is optional: an integer from -720 to 840, measured east of UTC (180 for Bahrain). The app sends its current device offset with each message. The backend uses its own clock to supply the current date and weekday to the AI in that offset, allowing it to select today's scheduled workout or rest day. Requests without an offset use an explicitly labeled UTC fallback.

**200** (reply text varies):

```json
{"Chatbot":"Your plan includes an upper-body session. Start with the exercises listed for today's workout day."}
```

The response is one complete string, not a stream or a message object. The backend reads a bounded snapshot of the current user's profile, plans, schedule, and logs, plus up to 20 prior chat messages. Chat cannot modify plans or write fitness logs.

Accepted user messages are saved before the AI call and count toward a rolling quota of 30 messages/hour, even if generation fails. A successful assistant reply is also saved. The request has a 60-second processing deadline. Manual retries create new messages and consume quota; there is no idempotency key.

Specific failures:

| Status | JSON response | Meaning |
| --- | --- | --- |
| 400 | `{"Chatbot":"Invalid JSON"}` | Decode/unknown-field/extra-value error |
| 400 | `{"Chatbot":"Invalid Request Input"}` | Invalid message or UTC offset |
| 413 | `{"Chatbot":"Request body is too large"}` | Body exceeds limit |
| 429 | `{"Chatbot":"Limit reached: 30 messages per hour. Please try again later."}` | Chat quota; includes `Retry-After: 3600` |
| 503 | `{"Chatbot":"Chat service is not configured"}` | No configured API key; message not saved |
| 502 | `{"Chatbot":"Your message was saved, but the AI could not reply. Please try again later."}` | Provider error/incomplete reply |
| 504 | `{"Chatbot":"Your message was saved, but the AI could not reply. Please try again later."}` | AI processing deadline |

Database failures use the shared errors below. General throttling can separately return a plain-text 429 without the chat quota header.

### QUERY /api/chat

Latest 10 messages:

```json
{}
```

Or a bounded older page:

```json
{"limit":10,"before":123}
```

`limit` is an integer from 1 to 100 (default 10). `before` is a nonnegative integer message ID (default 0, meaning newest page). A nonzero `before` returns IDs strictly less than that value. To load older messages, send the first/oldest ID in the current page as the next `before`.

**200:**

```json
{
  "Chatbot":[
    {"id":121,"sender":"user","message":"How should I train today?","created_at":"2026-09-23T10:00:00Z"},
    {"id":122,"sender":"assistant","message":"Start with your scheduled session and a warm-up.","created_at":"2026-09-23T10:00:02Z"}
  ]
}
```

Each page is chronological (ascending ID), scoped to the session user, and excludes deleted messages. Empty history is `{"Chatbot":[]}`. Strict JSON and 32 KiB limits also apply here. Invalid pagination returns 400. Reading history does not consume the hourly message quota and does not require an AI key. See [the chat implementation notes](pkg/chatBot/README.md) for context details.

## Errors

Most handler errors use the same envelope as that route's success response. For example, profile errors are:

| Status | Example JSON | Meaning |
| --- | --- | --- |
| 400 | `{"Profile":"Invalid JSON"}` | Malformed JSON, wrong field types, or empty required body |
| 400 | `{"Profile":"Invalid Request Input"}` | Failed validation |
| 403 | `{"Profile":"Forbidden Operation"}` | Shared ownership error shape; used on routes with ownership checks |
| 404 | `{"Profile":"Couldn't Find The Resource"}` | Database lookup returned no row |
| 405 | `{"Profile":"Method Not Allowed"}` | Unsupported HTTP method |
| 500 | `{"Profile":"DB error has occurred"}` | Database failure, including some constraint violations |
| 500 | `{"Register":"Internal Server Error"}` | Internal failure, e.g. sending verification email |

Substitute the envelope from the route index (`WorkoutLogs`, `Exercises`, etc.). Auth-specific and chat-specific messages are listed in their sections. Profile creation is atomic. Duplicate resources return 409, invalid storage bounds or foreign-key references return 400, and temporary database failures return 503 with `Retry-After`.

Authentication, CORS, admission and throttle errors use `application/json` with the envelope `{"Error":"message"}`:

| Status | Error message | Cause |
| --- | --- | --- |
| 401 | `Unauthorized` | Missing, invalid, expired, deleted, or User-Agent-mismatched session, or deleted user |
| 503 | `Authentication service temporarily unavailable` | Session lookup/revocation database failure; includes Retry-After |
| 403 | `Origin not allowed` | Browser origin is not allowlisted |
| 429 | `Too many requests` | General rate limit |
| 429 | `Invalid Remote Address` | Public auth IP parsing failed |
| 503 | `Service busy; retry later` | Admission cap reached; Retry-After: 1 |

Chat handlers also have an internal JSON 401 `{"Chatbot":"Unauthorized"}` check, but normal missing/invalid sessions are rejected first by middleware with the `Error` JSON envelope. Unknown URLs use Go's default plain-text 404. Clients should check Content-Type before parsing JSON.

## Typical client workflow

1. Register, verify the email code, and log in. Preserve the cookie and User-Agent.
2. Create the profile once. Read the profile to obtain `UserID` for logout.
3. Query nutrition plan, workout plan, and workout days.
4. Query scheduled exercises for a day's `ID`; resolve each `ExerciseID` through the exercise catalog.
5. Post a workout log after training; query logs to obtain its `ID`.
6. Post exercise-set logs using that workout-log ID and catalog exercise IDs. Post weight logs separately.
7. Send chat messages or read history as needed, then log out with `userId`.

No HTTP endpoints currently update/delete profiles, plans, schedules, logs, exercises, or chat history. Plan/schedule generation helpers are internal functions, not additional routes.
