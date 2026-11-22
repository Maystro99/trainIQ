# TrainIQ Automated Black-Box Test Summary

Generated: 2026-11-06T17:37:46+03:00 (Asia/Bahrain).

Declared cases: **232**. Actually executed to a Pass/Fail outcome: **227**. Pass: **227**; Fail: **0**; Skip: **5**; Blocked: **0**.

Pass rate: **100.00%** = 227 / (227 + 0) × 100; Skip and Blocked excluded. Total wall time: **590.949 s**, including provisioning, waits and cleanup. Per-case durations include setup/call/teardown and intentional pacing; these are not server performance benchmarks.

## Environment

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
- **mysql_image**: "sha256:[TOKEN]"
- **backend_binary_sha256**: "1d37b0105e0936179941bbfee8e94527d44b32cb6a5425f14d94e44fce0621a3"
- **backend_url**: "http://127.0.0.1:55867"
- **preflight**: "OPTIONS /api/login returned 204; database readiness confirmed separately"
- **cleanup**: "Disposable backend, SMTP/AI services, MySQL container and tmpfs data removed"
- **source_unchanged_during_run**: true
- **environment_error**: null
- **diagnostics**: {"verification_code_logged": true, "simulated_provider_requests": 37}
- **selection**: "all declared cases"
- **slow_cases**: "enabled"
- **pytest_exit_code**: 0
- **collection_errors**: []
- **testing_libraries**: {"pytest": "8.4.2", "requests": "2.32.5", "aiosmtpd": "1.4.6"}
- **report_rendering_note**: "Re-rendered from recorded pytest outcomes after export-format validation; recorded HTTP evidence, statuses and execution durations retained. The initial export masked the MySQL image digest and some long synthetic strings as [TOKEN]; those values were not reconstructed. The PRO-105 skip explanation was clarified: DELETE was exercised; no PUT/PATCH execution is claimed."
- **framework_validation**: "Separate checks: 4 framework regression tests passed; missing live-key run returned exit 2 with one Blocked case and N/A pass rate; final focused healthy run passed 2 selected cases with exit 0. These are excluded from this full API run count."
- **route_coverage**: {"declared_business_operations": 20, "business_operations_observed_with_2xx": 20, "successful_operations": ["POST /api/chat", "POST /api/login", "POST /api/logout", "POST /api/logs/exercise", "POST /api/logs/weight", "POST /api/logs/workout", "POST /api/profile", "POST /api/register", "POST /api/resend", "POST /api/verify", "QUERY /api/chat", "QUERY /api/exercise", "QUERY /api/logs/exercise", "QUERY /api/logs/weight", "QUERY /api/logs/workout", "QUERY /api/plan", "QUERY /api/profile", "QUERY /api/workout/day/exercises", "QUERY /api/workout/days", "QUERY /api/workout/plan"], "missing_successful_operations": [], "options_paths_observed_with_204": ["/api/chat", "/api/exercise", "/api/login", "/api/logout", "/api/logs/exercise", "/api/logs/weight", "/api/logs/workout", "/api/plan", "/api/profi… [full value in JSON]

## Findings and evidence

- **DIAG-001 — Verification code exposed in backend logs (High).** A separate runtime log diagnostic detected the pattern `token: [REDACTED]` during SMTP verification. This is not an API test outcome. Reproduce by registering a synthetic account against the local SMTP sink and inspecting the isolated process log; `backend/pkg/auth/sendEmail.go:16` logs the raw code. Code values and raw logs are not retained. Remove the code logging in a separately reviewed application fix and restrict log access.

## Skipped and blocked cases

- AI-005: Live OpenAI not selected; run --ai live with TRAINIQ_BLACKBOX_OPENAI_KEY
- AUTH-013: 24-hour wall-clock expiry requires a long-running environment; no DB clock manipulation is used
- PRO-105: No update route: POST creates once and QUERY reads; unsupported DELETE is tested separately
- PRG-006: No update/delete route exists; unsupported methods are tested separately
- PRG-007: No update/delete route exists; unsupported methods are tested separately

## Limitations

This run tests HTTP interfaces of the actual Go backend against an isolated MySQL database. API outcomes are checked through HTTP, never SQL table assertions. SELECT 1 is used solely for database startup readiness. Verification codes come from the local SMTP sink's HTTP mailbox. Email delivery to real providers, physical-device behavior, 24-hour session expiry, SQLite startup snapshots, and database failover are outside this automated evidence. The application has no profile update or log update/delete operations. Simulated AI results establish boundary handling, not live OpenAI integration or response quality. Existing native tests use controlled responses and are separate from this run.
