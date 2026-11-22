# TrainIQ automated black-box testing

Run from the repository root:

```sh
python3 blackbox-tests/run_tests.py
```

The runner creates its Python virtual environment and installs the pinned dependencies when needed. It builds the unchanged Go backend, starts a separate disposable MySQL 8.0 container on a random local port, captures verification mail in a local SMTP sink, runs HTTP-only pytest tests, writes all six reports, and removes the temporary services and database. The existing backend `.env`, existing database containers, users and frontend edits are not used or modified.

Allow several minutes. Verification expiry waits 92 real seconds and replacement-code testing waits 31 seconds. Requests are paced below the backend's public/authenticated throttles; writes are never automatically retried. A test's duration includes pacing and setup, so it is not a server latency benchmark.

Prerequisites: Python 3.11+ with venv/pip, Docker daemon access, `mysql:8.0`, Go compatible with `backend/go.mod` (currently 1.26.1) and a C compiler/CGO. First setup may download dependencies/toolchains/images. Reports record the actual interpreter, platform, selected Go toolchain, source revision/digest, image identity, provider mode and cleanup result.

```sh
# Inventory only: no services, no execution claims
python3 blackbox-tests/run_tests.py --collect-only

# Shorter run; the two slow cases are visibly skipped
python3 blackbox-tests/run_tests.py --skip-slow

# Focused rerun; the report explicitly identifies the selected subset
python3 blackbox-tests/run_tests.py --select 'AUTH or NUT'

# Live AI: export a dedicated key in your shell, then run explicitly
python3 testing/run_all.py --live-ai --live-budget-usd 0.05 --input-usd-per-million "$MODEL_INPUT_PRICE" --output-usd-per-million "$MODEL_OUTPUT_PRICE" --live-price-source "official URL and verification date"

# Framework regression checks, separate from API evidence
blackbox-tests/.venv/bin/python -m pytest blackbox-tests/framework_tests -q -c /dev/null -p no:cacheprovider
```

The expanded runner provides request/cost guards for live mode; the legacy unbudgeted `--ai live` entry point now reports Blocked. Live mode reads only `TRAINIQ_BLACKBOX_OPENAI_KEY`, makes real OpenAI calls and uses the backend's configured model. It does not inherit a provider key from `backend/.env`. Simulated upstream failures/quota/long-message exercises are skipped in live mode to keep those results clearly separate. The explicit live case is skipped by default. No valid AI response requires exact wording.

## What is tested

Eight modules cover authentication, registration/verification/resend, profiles, generated workout plans/catalog/sessions/sets, independent nutrition oracles, progress persistence/pagination, coach structure/history/provider failure behavior, and local security/error handling. Every parameterized case has a unique ID, objective, declared input and expected output, technique and environment label. The generated inventory is the authority for the current count; use `--collect-only` to list it.

All application operations use real HTTP requests to the Go server. Dedicated accounts are created through register→SMTP mailbox→verify→login. Tests never call Go application functions or query database tables. A standalone SQL `SELECT 1` is used only for container readiness. Observed data persistence is verified through a new HTTP login followed by reads. No SQL assertions, seeded verified users or application monkey patches are used.

Some code-level claims in the old root audit are stale; current source analysis is in [REPOSITORY_ANALYSIS.md](docs/REPOSITORY_ANALYSIS.md). Fixed hand-worked calorie and macro expectations are in [NUTRITION_ORACLES.md](docs/NUTRITION_ORACLES.md). Execution evidence and framework validation are in [IMPLEMENTATION_VALIDATION.md](docs/IMPLEMENTATION_VALIDATION.md). Physical-device scenarios are listed separately in [MANUAL_MOBILE_TESTS.md](docs/MANUAL_MOBILE_TESTS.md). Existing frontend Node/Jest and internal Go tests are not rerun or added to black-box pass counts.

## Reports and status semantics

Each execution creates `test-results/YYYY-MM-DD_HH-MM-SS/` in Asia/Bahrain time:

- `BlackBox_Test_Report.html`: printable landscape report, actual environment, totals/chart, feature groups, case inputs/expectations/results and expandable sanitized HTTP evidence.
- `BlackBox_Test_Results.csv` and `.json`: every case and its sanitized request/response observations, reasons and execution duration.
- `BlackBox_Test_Summary.md`: actual statistics, findings, skipped/blocked cases and limitations.
- `BlackBox_Test_Cases.md`: declared inventory with inputs, techniques and expectations.
- `TM471B_Section_4_11.md`: generated academic section 4.11.1–4.11.6 using the actual run.

Pass requires a completed test with successful assertions. Fail denotes an executed assertion or test error; setup failures/unavailable prerequisites are Blocked. Skip denotes an explicit unsupported/manual/excluded scenario. Collected but unexecuted tests remain Blocked. Tests never executed are never marked Pass. The executed count is Pass+Fail; preparation requests do not turn blocked cases into completed tests. Pass rate = Pass/(Pass+Fail)×100; Skip/Blocked are excluded. No completed cases means N/A, not 100%.

Exit 0 requires at least one completed case, no failures, no blocked cases, successful collection/provisioning and successful cleanup. Failed tests return pytest's nonzero code; blocked/broken/empty environments also return nonzero. Explicitly skipped unsupported features do not by themselves fail a healthy run. Environment failures still collect cases and generate all six reports. Dependency bootstrap failures create an infrastructure-only blocked report rather than pretending that API tests ran.

JSON contains complete sanitized response bodies and selected safe headers; cookies, verification codes, account names/email and passwords are redacted. Fixtures use synthetic measurements, not personal information. Reports do not retain raw backend logs or SMTP messages. A separate log diagnostic can establish credential leakage without retaining the code itself; this is identified separately from API results.

## Isolation and cleanup

MySQL gets a uniquely named `trainiq-bb-*` container labeled `trainiq.blackbox=true`, with tmpfs storage and automatic removal; only this container is removed. The Go binary runs from a temporary directory with explicit synthetic environment values, preventing `.env` loading. Cleanup terminates that process, stops test SMTP/provider servers, closes HTTP sessions and removes its container/data and temporary build. No account deletion API exists, so destroying the owned database is the supported cleanup boundary.

Normal failures and Ctrl-C run cleanup. An uncatchable kill or host crash may require removing the specific orphaned test container shown by `docker ps --filter label=trainiq.blackbox=true`; inspect its name before removal. Existing `fitness_mysql` and `fitness_adminer` containers are unrelated and must be preserved.

The default SMTP sink tests the email protocol and app verification flow; it does not prove internet delivery. Simulated AI is explicitly labeled and is never presented as live OpenAI evidence. Natural 24-hour expiry is skipped; profile editing and log editing/deletion are absent. SQLite snapshot behavior, database outages, race/load testing and physical-device rendering are outside this black-box run. Manual checks are not silently included in automated statistics.
