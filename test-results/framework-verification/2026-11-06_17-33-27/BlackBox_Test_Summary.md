# TrainIQ Automated Black-Box Test Summary

Generated: 2026-11-06T17:33:42+03:00 (Asia/Bahrain).

Declared cases: **2**. Actually executed to a Pass/Fail outcome: **2**. Pass: **2**; Fail: **0**; Skip: **0**; Blocked: **0**.

Pass rate: **100.00%** = 2 / (2 + 0) × 100; Skip and Blocked excluded. Total wall time: **15.725 s**, including provisioning, waits and cleanup. Per-case durations include setup/call/teardown and intentional pacing; these are not server performance benchmarks.

## Environment

- **execution_started**: "2026-11-06T17:33:27+03:00"
- **python**: "3.14.4"
- **platform**: "Linux-7.0.0-42-generic-x86_64-with-glibc2.43"
- **timezone**: "Asia/Bahrain"
- **database**: "Disposable MySQL 8.0 Docker container with tmpfs storage"
- **sqlite**: "Disabled; optional startup snapshot is not used by API reads/writes"
- **smtp_boundary**: "SIMULATED local SMTP sink with HTTP mailbox; no internet email delivery"
- **ai**: "SIMULATED local Responses API boundary service"
- **scope**: "HTTP API black-box; mobile UI excluded"
- **source_revision**: "75c8965f68ed22dc942aeea1fc8fc44763594333"
- **application_source_sha256**: "1900cea24f78fecfcab916c211b0c128671c4a1eb1f0be0a254381d7eebf69af"
- **go**: "go version go1.26.1 linux/amd64"
- **mysql_image**: "sha256:a123df39bc7c56bb6e40f8e5ef90469cc191dd7afcbf6e0d618c61a12e225dde"
- **backend_binary_sha256**: "1d37b0105e0936179941bbfee8e94527d44b32cb6a5425f14d94e44fce0621a3"
- **backend_url**: "http://127.0.0.1:34251"
- **preflight**: "OPTIONS /api/login returned 204; database readiness confirmed separately"
- **cleanup**: "Disposable backend, SMTP/AI services, MySQL container and tmpfs data removed"
- **source_unchanged_during_run**: true
- **environment_error**: null
- **diagnostics**: {"verification_code_logged": true, "simulated_provider_requests": 0}
- **selection**: "AUTH-001 or NUT-003"
- **slow_cases**: "enabled"
- **pytest_exit_code**: 0
- **collection_errors**: []
- **testing_libraries**: {"pytest": "8.4.2", "requests": "2.32.5", "aiosmtpd": "1.4.6"}
- **route_coverage**: {"declared_business_operations": 20, "business_operations_observed_with_2xx": 7, "successful_operations": ["POST /api/login", "POST /api/profile", "POST /api/register", "POST /api/verify", "QUERY /api/logs/weight", "QUERY /api/plan", "QUERY /api/profile"], "missing_successful_operations": ["POST /api/chat", "POST /api/logout", "POST /api/logs/exercise", "POST /api/logs/weight", "POST /api/logs/workout", "POST /api/resend", "QUERY /api/chat", "QUERY /api/exercise", "QUERY /api/logs/exercise", "QUERY /api/logs/workout", "QUERY /api/workout/day/exercises", "QUERY /api/workout/days", "QUERY /api/workout/plan"], "options_paths_observed_with_204": []}

## Findings and evidence

- **DIAG-001 — Verification code exposed in backend logs (High).** A separate runtime log diagnostic detected the pattern `token: [REDACTED]` during SMTP verification. This is not an API test outcome. Reproduce by registering a synthetic account against the local SMTP sink and inspecting the isolated process log; `backend/pkg/auth/sendEmail.go:16` logs the raw code. Code values and raw logs are not retained. Remove the code logging in a separately reviewed application fix and restrict log access.

## Skipped and blocked cases

None.

## Limitations

This run tests HTTP interfaces of the actual Go backend against an isolated MySQL database. API outcomes are checked through HTTP, never SQL table assertions. SELECT 1 is used solely for database startup readiness. Verification codes come from the local SMTP sink's HTTP mailbox. Email delivery to real providers, physical-device behavior, 24-hour session expiry, SQLite startup snapshots, and database failover are outside this automated evidence. The application has no profile update or log update/delete operations. Simulated AI results establish boundary handling, not live OpenAI integration or response quality. Existing native tests use controlled responses and are separate from this run.
