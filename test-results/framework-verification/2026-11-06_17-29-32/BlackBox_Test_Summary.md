# TrainIQ Automated Black-Box Test Summary

Generated: 2026-11-06T17:29:32+03:00 (Asia/Bahrain).

Declared cases: **1**. Actually executed to a Pass/Fail outcome: **0**. Pass: **0**; Fail: **0**; Skip: **0**; Blocked: **1**.

Pass rate: **N/A (no completed tests)** = 0 / (0 + 0) × 100; Skip and Blocked excluded. Total wall time: **0.253 s**, including provisioning, waits and cleanup. Per-case durations include setup/call/teardown and intentional pacing; these are not server performance benchmarks.

## Environment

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

## Findings and evidence

No defect was established by the executed checks. This does not prove that untested behavior is correct.

## Skipped and blocked cases

- AUTH-001: BLOCKED: Live mode requires TRAINIQ_BLACKBOX_OPENAI_KEY; production .env is never loaded by the harness

## Limitations

This run tests HTTP interfaces of the actual Go backend against an isolated MySQL database. API outcomes are checked through HTTP, never SQL table assertions. SELECT 1 is used solely for database startup readiness. Verification codes come from the local SMTP sink's HTTP mailbox. Email delivery to real providers, physical-device behavior, 24-hour session expiry, SQLite startup snapshots, and database failover are outside this automated evidence. The application has no profile update or log update/delete operations. Simulated AI results establish boundary handling, not live OpenAI integration or response quality. Existing native tests use controlled responses and are separate from this run.
