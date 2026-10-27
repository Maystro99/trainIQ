# Chat API

All requests require the existing `session` cookie. Identity comes from the session;
clients cannot supply a user ID, role, profile snapshot, or conversation history.
The existing MySQL startup schema already creates `chat_messages` in the configured database, so
no new table or migration is needed. Chat reads and writes use MySQL directly.

## Send a message

`POST /api/chat` with `Content-Type: application/json`:

```json
{"message":"How should I adjust my workout for my goal?","utc_offset_minutes":180}
```

The existing success shape remains unchanged:

```json
{"Chatbot":"Assistant reply..."}
```

- Messages are trimmed and must contain visible text, with at most 2,000 Unicode
  characters. Blank messages, unsupported control characters, incorrect types,
  unknown fields, malformed JSON and multiple JSON values return HTTP 400.
- Request bodies above 32 KiB return HTTP 413.
- Each user can submit 30 messages per rolling hour, across sessions and server
  restarts. The database user-row lock serializes quota checks and inserts.
  HTTP 429 includes a conservative `Retry-After: 3600` header. The existing general
  API throttle also applies.
- Accepted user messages are saved before the AI request. They count toward the
  quota even if generation fails. Replies are saved with sender `assistant` before
  returning success; inputs use sender `user`.
- Provider failures or incomplete replies return HTTP 502; a provider deadline
  returns 504. The saved user message remains available in history. There are no
  automatic provider retries or idempotency keys; a manual resubmission creates
  another message and consumes another quota slot.
- `OPENAI_API` remains supported, with `OPENAI_API_KEY` as a fallback. Missing
  configuration returns HTTP 503 before saving a message.
- `utc_offset_minutes` is optional and must be an integer between -720 and 840,
  measured east of UTC (Bahrain is 180). The app supplies the device's current
  offset on every send. The server computes the current date and weekday from its
  own clock using that offset; clients do not supply a date. Older clients that
  omit the offset use UTC, explicitly marked as a fallback in the AI context.

## Read history

Use `QUERY /api/chat` with a JSON body, matching the other project endpoints:

```json
{"limit":10,"before":123}
```

Send `{}` for the latest 10 messages. Chat history supports only the `QUERY` method.

`limit` defaults to 10, with an allowed range of 1–100. Omit `before` to retrieve
latest messages. To fetch an older page, use the first message's ID as `before`.
Each page is returned in chronological order, scoped to the signed-in user, with
soft-deleted messages excluded. An empty history returns `{"Chatbot":[]}`.

The app loads the latest 10 messages when the chat opens. Scrolling to the top
automatically fetches the next 10 older messages while keeping the current scroll
position. Loading stops when no more history is available.

```json
{"Chatbot":[{"id":123,"sender":"user","message":"Hello","created_at":"2026-09-23T10:00:00Z"}]}
```

## AI context

Each request reads an explicit allowlist of this user's fitness data: username,
profile, nutrition plans, workout plans/days, scheduled exercises and technique
instructions, weight logs, workout logs, and exercise sets. Passwords, emails,
session tokens and other users' records are excluded. The AI gets a read-only
snapshot and cannot execute SQL or modify plans.

The snapshot contains recent records, not unlimited lifetime history: up to 10
nutrition/workout plans each, 70 workout days, 300 scheduled exercises, 30 weight
and workout logs each, and 100 exercise sets. Notes/instructions are capped at
1,000 characters. Missing fields remain null and missing sections remain empty.
The prompt tells the model these limits and treats database text as data rather
than instructions. Up to 20 previous messages (24 KB total) provide conversation
context. The model remains `gpt-5.4-mini`, output is capped at 1,800 tokens, and
OpenAI response storage is disabled via `store: false`.

The coach is instructed to stay within fitness, general health, nutrition and
TrainIQ guidance, and to decline unrelated tasks, including code or scripts even
when framed as fitness projects. Replies should be concise and use short
paragraphs, simple lists, occasional headings and bold emphasis. The chat screen
renders headings, lists and bold text for both new and saved assistant replies.
Each AI request also receives the current date, weekday and UTC offset in its
instructions. The coach uses this fresh context to select today's workout day
and exercises, including rest days, instead of guessing the weekday from history.

### KITO coaching instructions and evaluation

KITO's production instructions live in
[`../helpers/kito_prompt.txt`](../helpers/kito_prompt.txt) and are embedded in the
Go binary; rebuild and restart the backend after editing them. They define record
selection, calculation checks, coaching adaptations, Arabic responses, health
boundaries and the app's supported capabilities. This is instruction improvement,
not model fine-tuning. The model remains `gpt-5.4-mini`.

History accepts only user/assistant roles and is limited to the latest 20 messages
within 24 KB. The fresh snapshot follows history, immediately before the current
question, so earlier assistant statements do not override current saved records.

The synthetic coaching dataset is
[`../helpers/testdata/kito_eval.json`](../helpers/testdata/kito_eval.json). Each
scenario includes explicit review criteria, a fixed server calendar, and optional
record/history overrides. Ordinary `go test ./...` uses no API credits. To run the
live evaluation from `backend/`:

```sh
KITO_LIVE_EVAL=1 KITO_EVAL_REPORT=/tmp/kito-review.json \
  go test ./pkg/helpers -run '^TestKitoLiveEvaluation$' -count=1 -v -timeout=30m
```

This opt-in command uses paid OpenAI requests with synthetic data only. It reads
`OPENAI_API`, then `OPENAI_API_KEY`, or the same keys from `backend/.env` if neither
is set. It always uses the official OpenAI endpoint, disables response storage and
automatic retries, and stops on the first provider failure. Set
`KITO_EVAL_CASE=minor` (or another scenario ID) to run one case. Reports include
responses, review criteria, prompt hash and latency, without API credentials.

A passing live test means the provider returned complete replies. Review each
reply against its criteria before assessing coaching quality; the suite does not
automatically certify advice as correct or medically reviewed. See the
[evaluation report](../../../docs/evaluations/kito/RESULTS.md) for observed behavior
and limitations. This follows the separation between generation checks and
task-specific quality evaluation in the
[OpenAI evaluation guidance](https://developers.openai.com/api/docs/guides/evaluation-best-practices).

Conversation history is supplied explicitly as described in the
[official OpenAI documentation](https://developers.openai.com/api/docs/guides/conversation-state).

## Project structure

- `chatBot`: method dispatch and POST/QUERY request handling.
- `validators/chatValidators.go`: message and pagination validation.
- `global`: shared chat model and limit constants.
- `database/queries/chatQueries.go`: add messages/replies and read history.
- `database/queries/chatContextQueries.go`: user-scoped fitness context queries.
- `helpers/chatBot.go`: build the AI conversation and generate a reply.
- `responses`: shared JSON parsing and response helpers. Chat uses
  `StrictJsonRequest` to preserve field and body validation without changing
  JSON parsing for existing endpoints.
