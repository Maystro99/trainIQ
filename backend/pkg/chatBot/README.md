# Chat API

All requests require the existing `session` cookie. Identity comes from the session;
clients cannot supply a user ID, role, profile snapshot, or conversation history.
The existing MySQL startup schema already creates `chat_messages` in the configured database, so
no new table or migration is needed. Chat reads and writes use MySQL directly.

## Send a message

`POST /api/chat` with `Content-Type: application/json`:

```json
{"message":"How should I adjust my workout for my goal?"}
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

## Read history

Use `QUERY /api/chat` with a JSON body, matching the other project endpoints:

```json
{"limit":50,"before":123}
```

Send `{}` for the latest 50 messages. Chat history supports only the `QUERY` method.

`limit` defaults to 50, with an allowed range of 1–100. Omit `before` to retrieve
latest messages. To fetch an older page, use the first message's ID as `before`.
Each page is returned in chronological order, scoped to the signed-in user, with
soft-deleted messages excluded. An empty history returns `{"Chatbot":[]}`.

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
