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
OPENAI_API_KEY=replace_with_api_key_if_using_chat
```

Use `fitness_app` as the database name: schema and application queries explicitly reference it. The database must exist before the application connects; Compose creates it. The configured database user must be able to create the application tables.

From the repository root:

```sh
cd backend
docker compose up -d
# Wait for MySQL to accept connections before starting Go.
go mod download
go run .
```

Startup initializes the MySQL schema, seeds/repairs the exercise catalog, initializes `data/cache.db`, and copies MySQL tables into SQLite. API reads and writes use MySQL; SQLite is a startup snapshot, not a live API fallback. Keep the source SQL files available when running the server.

`SERVER_PORT` defaults to `9090`. SMTP host/port default to `smtp.gmail.com:587`; `SMTP_FROM` and `SMTP_PASSWORD` are needed for registration/resending. Chat reads `OPENAI_API` first, then `OPENAI_API_KEY`; missing both affects chat POST only.

## Calling the API

Base URL: `http://localhost:9090`.

- Send JSON bodies with `Content-Type: application/json`.
- Read endpoints use the literal HTTP method **`QUERY`**, not `GET`. Filters belong in the JSON body, not URL query parameters. In Postman, enter `QUERY` as a custom method and select a raw JSON body.
- Unless an endpoint says its body is ignored, send at least `{}` for a read. An empty body fails JSON decoding.
- Protected routes require the `session` cookie issued by login. Bearer tokens are not implemented, even though CORS allows the `Authorization` header.
- Preserve the same `User-Agent` used at login. A different agent invalidates and deletes the session. Logging in again replaces the user's existing session token.
- Login sets an HttpOnly, SameSite=Lax cookie for `/`, without an explicit expiry. There is no active server-side session expiry check.
- Browser clients need `credentials: "include"`. Cross-origin calls must also satisfy browser cookie rules; `credentials` does not override SameSite restrictions. CORS currently reflects the request's Origin and allows credentials.
- General throttling allows 2 requests/second with a burst of 3, keyed by user for protected routes and by IP for the four public auth routes. Space out calls; chat has a separate hourly quota.
- Every registered route accepts `OPTIONS` and returns **204 with no body**, before authentication or throttling. Other unsupported methods return 405 after middleware checks. Advertising GET/PATCH/DELETE in CORS does not implement them.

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

`TimeStamp` and `Updated` are database-derived strings, not Unix numbers. Chat's `created_at` is an RFC 3339 timestamp. Date columns such as `LogDate`/`CompletedDate` are currently scanned through the MySQL driver with `parseTime=true`, so they can appear as RFC 3339 midnight strings rather than bare `YYYY-MM-DD`. Timezone offsets depend on the server configuration.

List queries return an array (including `[]` when empty). Single-record queries return an object, or 404 if absent. Most non-chat handlers ignore unknown JSON fields and decode only the first JSON value; send exactly the documented object anyway. Chat rejects unknown fields and extra JSON values.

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

All three fields are required strings. Username must contain only Unicode letters and have a UTF-8 byte length of 3–20 (no spaces, digits, or underscores). Email must match the backend email pattern. Password must have at least 8 bytes and include uppercase, lowercase, a digit, and punctuation/symbol. Use no more than 72 bytes because account creation later hashes with bcrypt. Username and email must not already exist; they are stored lowercase after verification.

**200:**

```json
{"Register":"Operation Completed Successfully"}
```

This sends a four-digit email code and stores a pending registration for 90 seconds. It does not create an account or log in. Pending registrations are in memory and disappear on restart. Invalid fields or existing username/email return 400 `Invalid Request Input`; email delivery failures return 500 `Internal Server Error`.

### POST /api/verify

Public. Use the emailed code as a string, preserving leading zeroes:

```json
{"email":"alex@example.com","token":"0123"}
```

**201:**

```json
{"Verify":"Created Successfully"}
```

Creates the account and removes its pending registration. Login is still required. Email lookup is case-insensitive. Specific **400** responses:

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

Requires an existing pending registration. Wait at least 30 seconds after the last code was generated. Resending replaces the previous code and starts another 90-second expiry. An expired registration can still be resent while it remains in memory.

**400:**

```json
{"Resend":"Email not found. Please register again."}
```

**403:**

```json
{"Resend":"Wait 30 seconds to resend"}
```

SMTP failure returns 500 `Internal Server Error` (the replacement code has already been stored).

### POST /api/login

Public. Request (username, not email):

```json
{"username":"alex","password":"StrongPass1!"}
```

**200**, plus `Set-Cookie: session=...; Path=/; HttpOnly; SameSite=Lax`:

```json
{"Login":"Operation Completed Successfully"}
```

Username lookup is lowercased. Incorrect credentials return **400**:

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
| `height` | number | Positive, centimeters |
| `weight` | number | Positive, kilograms |
| `body_fat` | string | Numeric percentage from 0 inclusive to 100 exclusive; e.g. `"20"`, `"20%"`, `"0"` |
| `target_weight` | number | Positive, kilograms |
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

Invalid input returns 400. Height and body-weight database columns use `DECIMAL(5,2)`, so values above 999.99 can fail at the database despite passing positive-number validation.

This is an insert, not an update: only one profile per user is allowed. Reposting an existing profile normally returns 500 `DB error has occurred`. Creation spans multiple writes without one encompassing transaction: a later failure may leave a profile or partial plan behind, and retrying is not an update/recovery mechanism. There is no profile update route.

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

Generated during profile creation. The backend truncates TDEE to an integer, then subtracts 400 kcal for weight loss or adds 400 for weight gain. Protein and fat derive from lean body mass; carbs use the remaining calories. Targets are calculated from the submitted profile, not automatically updated by logging body weight. Missing plan returns 404. If multiple active rows exist, the query has no ordering guarantee; it does not explicitly select the newest plan.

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

The plural envelope contains one object. Missing plan returns 404; multiple active rows have no newest-row guarantee.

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

Omitted/zero `id` selects the list. A nonzero ID selects one record; missing records return 404 and another user's record returns 403. Negative IDs are not explicitly rejected here and generally return 404.

Days are ordered by plan ID, Monday–Sunday, then ID. Focus values generated by the backend include `rest`, `full_body`, `upper`, `lower`, `push`, `pull`, `legs`, `chest`, `back`, `shoulders`, `biceps`, `triceps`, and `core`. Training sessions are spread across the week starting Monday. Four days produce Monday upper, Tuesday lower, Thursday upper, Saturday lower, with rest on other days.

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

A positive `id` selects one object and takes precedence over other fields. Negative `id` returns 400; a missing positive ID returns 404. Without a nonzero `id`, all of `muscle_group` (nonempty string), `lastId` (nonzero integer), and `steps` (nonzero integer) are required; `{}` is invalid.

For pagination, use positive values: start `lastId` at 1. The SQL condition is **`ID >= lastId`**, ordered ascending, with at most `steps` records. Set the next `lastId` to the last returned ID **plus 1** to avoid duplicates. There is no total count or maximum page size. Negative pagination values are not rejected by the handler but are not a supported client convention and may fail in SQL.

Catalog groups: `Quadriceps`, `Hamstrings`, `Glutes`, `Hip Abductors`, `Hip Adductors`, `Calves`, `Lower Back`, `Chest`, `Back and Lats`, `Shoulders`, `Biceps`, `Triceps`, `Forearms`, `Core`, `Full Body`, `Cardio`.

The catalog is shared across users but still requires authentication. Results can include both `gym` and `home` entries; there is no request filter for `ExerciseType`. `VideoURL` can be empty (including seeded cardio entries). An unmatched muscle group/page returns `{"Exercises":[]}`.

## Weight logs

### POST /api/logs/weight

Request:

```json
{"weight":79.5,"note":"Morning weigh-in"}
```

`weight` is a required positive number in kg; `note` is a required nonempty string. Whitespace-only notes currently pass validation. The database weight limit is 999.99 kg. The server assigns the current server-local date; clients cannot choose a date or user.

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

Omitted/zero `id` selects the list. A nonzero ID selects one row: 404 if absent, 403 if owned by another user. Negative IDs are not explicitly rejected and generally return 404. There is no pagination/date filter.

## Workout logs

### POST /api/logs/workout

Request:

```json
{"workout_day_id":1,"duration_minutes":45,"note":"Completed"}
```

`workout_day_id` and `duration_minutes` are required positive integers. `note` is an optional string (defaults to `""`). The day must exist and belong to the session user (404/403 otherwise). The server assigns today's server-local date.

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

Selectors must be nonnegative integers; supplying both nonzero returns 400. A missing selected log/day returns 404; another user's selected log/day returns 403. There is no pagination/date filter.

## Exercise logs

### POST /api/logs/exercise

Request for one completed set:

```json
{"workout_log_id":1,"exercise_id":26,"set_number":1,"reps":12,"weight":20}
```

`workout_log_id`, `exercise_id`, `set_number`, and `reps` are required positive integers. `weight` is a number from 0 through 9999.99 kg; omitted weight defaults to 0 (bodyweight). The workout log must exist and belong to the session user, and the exercise must exist in the catalog. Use the catalog `ExerciseID`, not a scheduled-exercise row ID.

**200:**

```json
{"ExerciseLogs":"Operation Completed Successfully"}
```

No created ID is returned. There is no check that the exercise was scheduled for this workout day, and duplicate set numbers are not rejected. Invalid numeric values return 400, missing references 404, and another user's workout log 403.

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

Selectors must be nonnegative integers; supplying both nonzero returns 400. Missing selected sets/workout logs return 404; another user's parent workout log returns 403. Ordering: workout log ID descending, exercise ID ascending, set number ascending, then set-log ID ascending. There is no pagination.

## Chat

### POST /api/chat

Request:

```json
{"message":"What exercises are in my plan today?"}
```

`message` is a required string, trimmed before validation. It must contain visible text, have at most 2,000 Unicode code points, and contain no control characters except newline, carriage return, and tab. The request body is limited to 32 KiB. Unknown fields and extra JSON values return 400; oversized bodies return 413. Do not send user IDs, roles, profiles, or conversation history.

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
| 400 | `{"Chatbot":"Invalid Request Input"}` | Invalid message |
| 413 | `{"Chatbot":"Request body is too large"}` | Body exceeds limit |
| 429 | `{"Chatbot":"Limit reached: 30 messages per hour. Please try again later."}` | Chat quota; includes `Retry-After: 3600` |
| 503 | `{"Chatbot":"Chat service is not configured"}` | No configured API key; message not saved |
| 502 | `{"Chatbot":"Your message was saved, but the AI could not reply. Please try again later."}` | Provider error/incomplete reply |
| 504 | `{"Chatbot":"Your message was saved, but the AI could not reply. Please try again later."}` | AI processing deadline |

Database failures use the shared errors below. General throttling can separately return a plain-text 429 without the chat quota header.

### QUERY /api/chat

Latest 50 messages:

```json
{}
```

Or a bounded older page:

```json
{"limit":50,"before":123}
```

`limit` is an integer from 1 to 100 (default 50). `before` is a nonnegative integer message ID (default 0, meaning newest page). A nonzero `before` returns IDs strictly less than that value. To load older messages, send the first/oldest ID in the current page as the next `before`.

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

Substitute the envelope from the route index (`WorkoutLogs`, `Exercises`, etc.). Auth-specific and chat-specific messages are listed in their sections. Failed creation is not guaranteed to roll back earlier writes.

Authentication/throttle middleware errors are **plain text**, with a trailing newline, not JSON:

| Status | Body text | Cause |
| --- | --- | --- |
| 401 | `Cannot Get User Cookie` | No session cookie |
| 401 | `Cannot Get Token Information` | Unknown/deleted token or session lookup failure |
| 401 | `Invalid Token Information` | User-Agent mismatch; session deleted |
| 429 | `Too many requests` | General rate limit |
| 429 | `Invalid Remote Address` | Public auth IP parsing failed |

Chat handlers also have an internal JSON 401 `{"Chatbot":"Unauthorized"}` check, but normal missing/invalid sessions are rejected first by middleware with plain text. Unknown URLs use Go's default plain-text 404. Clients should check Content-Type before parsing JSON.

## Typical client workflow

1. Register, verify the email code, and log in. Preserve the cookie and User-Agent.
2. Create the profile once. Read the profile to obtain `UserID` for logout.
3. Query nutrition plan, workout plan, and workout days.
4. Query scheduled exercises for a day's `ID`; resolve each `ExerciseID` through the exercise catalog.
5. Post a workout log after training; query logs to obtain its `ID`.
6. Post exercise-set logs using that workout-log ID and catalog exercise IDs. Post weight logs separately.
7. Send chat messages or read history as needed, then log out with `userId`.

No HTTP endpoints currently update/delete profiles, plans, schedules, logs, exercises, or chat history. Plan/schedule generation helpers are internal functions, not additional routes.
