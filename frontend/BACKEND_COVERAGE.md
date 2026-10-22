# Backend features in the app

This map covers the user-facing routes registered in `backend/pkg/httpx/routes.go`.
Requests use the existing JSON envelopes, the custom `QUERY` method for reads,
and the session cookie for authentication.

| Backend route | Methods | Frontend entry point |
| --- | --- | --- |
| `/api/register` | POST | Register: username, email and password |
| `/api/verify` | POST | Verify: six-digit email code |
| `/api/resend` | POST | Verify: resend code with cooldown and expired-registration recovery |
| `/api/login` | POST | Login: username and password |
| `/api/logout` | POST | Profile: Sign out; sends `Profile.UserID` as `userId`, then clears navigation history |
| `/api/profile` | POST, QUERY | CreateProfile and Profile; all profile fields and training preferences |
| `/api/plan` | QUERY | Home and Plan: daily calories and macros |
| `/api/workout/plan` | QUERY | Plan: current workout split, goal and training-day count |
| `/api/workout/days` | QUERY | Home and Plan: weekly schedule and selected-day details |
| `/api/workout/day/exercises` | QUERY | WorkoutDetails: ordered exercises, sets, reps, rest and cardio duration; session logging uses scheduled exercise choices |
| `/api/exercise` | QUERY | Exercise library: muscle-group paging; exercise details, equipment, difficulty, home/gym type, instructions and video links |
| `/api/logs/weight` | POST, QUERY | Home/Progress check-ins; Progress trends and recent history; full activity history and individual check-in details |
| `/api/logs/workout` | POST, QUERY | WorkoutDetails: record a completed workout and view history filtered to that workout day; Progress: all sessions and individual session details |
| `/api/logs/exercise` | POST, QUERY | Workout session: record set number, reps and weight; view all sets for a session; full activity history: all sets, individual set details and their parent workout |
| `/api/chat` | POST, QUERY | TIKO: scoped fitness chat and automatic history pagination |

Selecting an already-loaded workout day or scheduled exercise displays its full
detail from the list response, which contains the same fields as the single-ID
read. Individual weight/workout/set records are fetched by saved record ID.

## Behavior that follows the backend contract

- Profile creation generates the nutrition plan and workout schedule automatically.
  The backend has no profile/plan editing or record deletion routes; the app does
  not offer unsupported edit/delete actions.
- Logout requires the session user's ID. The Profile response supplies `UserID`
  after profile creation; the login response itself does not expose an ID.
- Workout creation returns a success message without a new ID. After saving, the
  app shows that workout day's saved sessions so the user selects the actual
  record before attaching exercise sets. Workout creation is never retried
  automatically.
- Exercise-set requests use the catalog exercise ID and actual workout-log ID.
  Identical retries follow backend idempotency; conflicting values for an
  existing set number produce an inline conflict message and do not overwrite
  saved history. Zero kg is supported for bodyweight sets.
- Workout creation and check-ins use the date assigned by the server (UTC).
  Historical records show the year, and workout creation times are shown when
  available to distinguish sessions on the same day.
- Chat and activity pages use exclusive descending `before` cursors. The catalog
  uses an exclusive ascending `lastId` cursor. Full activity history includes
  records outside the Progress page's 7/30/90-day views.
- Progress summaries count one completion per workout day/date, matching Home.
  Detailed history preserves every saved session so each session's sets remain
  accessible.
- Saved sessions remain viewable if their old plan/day is unavailable. Exercise
  sets can still be selected from the library; unavailable catalog metadata does
  not erase the recorded reps and weight.
- Popup titles, close controls and navigation stay fixed while content scrolls.

## Verification

Run `npm test`, `npx tsc --noEmit`, and
`npx expo export --platform ios --output-dir /tmp/trainiq-ios-check` from
`frontend`. Contract tests cover payloads, both pagination directions, historical
record selection, numeric limits, conflicts, cache behavior and error handling.
Native component/navigation tests run with `npm run test:native` and controlled
API responses so they do not create real users, send verification emails or write
to an existing account. See [native app test results](TEST_RESULTS.md) for route
coverage, checks, fixes and the remaining physical-device testing.
