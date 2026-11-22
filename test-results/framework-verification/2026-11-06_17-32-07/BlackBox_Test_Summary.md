# TrainIQ Automated Black-Box Test Summary

Generated: 2026-11-06T17:32:08+03:00 (Asia/Bahrain).

Declared cases: **1**. Actually executed to a Pass/Fail outcome: **0**. Pass: **0**; Fail: **0**; Skip: **0**; Blocked: **1**.

Pass rate: **N/A (no completed tests)** = 0 / (0 + 0) × 100; Skip and Blocked excluded. Total wall time: **0.237 s**, including provisioning, waits and cleanup. Per-case durations include setup/call/teardown and intentional pacing; these are not server performance benchmarks.

## Environment

- **execution_started**: "2026-11-06T17:32:07+03:00"
- **python**: "3.14.4"
- **platform**: "Linux-7.0.0-42-generic-x86_64-with-glibc2.43"
- **timezone**: "Asia/Bahrain"
- **database**: "Disposable MySQL 8.0 Docker container with tmpfs storage"
- **sqlite**: "Disabled; optional startup snapshot is not used by API reads/writes"
- **smtp_boundary**: "SIMULATED local SMTP sink with HTTP mailbox; no internet email delivery"
- **ai**: "LIVE OpenAI API"
- **scope**: "HTTP API black-box; mobile UI excluded"
- **source_revision**: "75c8965f68ed22dc942aeea1fc8fc44763594333"
- **application_source_sha256**: "1900cea24f78fecfcab916c211b0c128671c4a1eb1f0be0a254381d7eebf69af"
- **go**: "go version go1.26.1 linux/amd64"
- **cleanup**: "Disposable backend, SMTP/AI services, MySQL container and tmpfs data removed"
- **source_unchanged_during_run**: true
- **environment_error**: "Live mode requires TRAINIQ_BLACKBOX_OPENAI_KEY; production .env is never loaded by the harness"
- **diagnostics**: {"simulated_provider_requests": 0}
- **selection**: "AUTH-001"
- **slow_cases**: "enabled"
- **pytest_exit_code**: 0
- **collection_errors**: []
- **testing_libraries**: {"pytest": "8.4.2", "requests": "2.32.5", "aiosmtpd": "1.4.6"}
- **route_coverage**: {"declared_business_operations": 20, "business_operations_observed_with_2xx": 0, "successful_operations": [], "missing_successful_operations": ["POST /api/chat", "POST /api/login", "POST /api/logout", "POST /api/logs/exercise", "POST /api/logs/weight", "POST /api/logs/workout", "POST /api/profile", "POST /api/register", "POST /api/resend", "POST /api/verify", "QUERY /api/chat", "QUERY /api/exercise", "QUERY /api/logs/exercise", "QUERY /api/logs/weight", "QUERY /api/logs/workout", "QUERY /api/plan", "QUERY /api/profile", "QUERY /api/workout/day/exercises", "QUERY /api/workout/days", "QUERY /api/workout/plan"], "options_paths_observed_with_204": []}

## Findings and evidence

No defect was established by the executed checks. This does not prove that untested behavior is correct.

## Skipped and blocked cases

- AUTH-001: BLOCKED: Live mode requires TRAINIQ_BLACKBOX_OPENAI_KEY; production .env is never loaded by the harness

## Limitations

This run tests HTTP interfaces of the actual Go backend against an isolated MySQL database. API outcomes are checked through HTTP, never SQL table assertions. SELECT 1 is used solely for database startup readiness. Verification codes come from the local SMTP sink's HTTP mailbox. Email delivery to real providers, physical-device behavior, 24-hour session expiry, SQLite startup snapshots, and database failover are outside this automated evidence. The application has no profile update or log update/delete operations. Simulated AI results establish boundary handling, not live OpenAI integration or response quality. Existing native tests use controlled responses and are separate from this run.
