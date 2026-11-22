# TrainIQ comprehensive testing

Run from the repository root:

```sh
python3 testing/run_all.py
```

This command reuses and extends `blackbox-tests/` and adds explicitly separate SQL integration, reliability, controlled performance, Node, Go, React Native component and actual Android UI phases. It creates `testing/reports/YYYY-MM-DD_HH-MM-SS/` with all 13 requested reports. Historical `test-results/` reports are never overwritten.

The runner uses the existing Python environment/dependencies (pytest, requests and aiosmtpd), the existing Node/Jest/TypeScript toolchain and Android's adb/UIAutomator. One additional pinned dependency, `uiautomator2`, provides a persistent instrumentation service because the legacy CLI produced transient or missing XML hierarchies on the installed Android image. UIAutomator was selected because it can interact with the actual Expo application on an installed emulator without a separate app-specific native instrumentation build; it does not substitute network requests for UI actions.

Prerequisites: Python venv/pip; Go compatible with `backend/go.mod`, CGO/C compiler, Docker with MySQL 8.0; installed frontend dependencies (`cd frontend && npm ci` when absent); and the Android prerequisites in [mobile/README.md](mobile/README.md). The first run may download the Python packages, Go toolchain/modules, MySQL image or matching Expo Go APK. All account passwords, database credentials and test SMTP/provider settings are generated in memory. The existing backend `.env` is not automatically loaded.

Discovery and predeclared criteria:

- [Feature inventory](reports/FEATURE_INVENTORY.md)
- [Planned coverage matrix](reports/TEST_COVERAGE_MATRIX.md)
- [Performance acceptance criteria](reports/PERFORMANCE_ACCEPTANCE_CRITERIA.md)

## Evidence and outcomes

Every case has an ID, feature/objective, steps/input, expected/actual outcome, PASS/FAIL/SKIP/BLOCKED status, duration, timestamp and JSON evidence location. Actual HTTP evidence remains sanitized. SQL integration checks may inspect the owned database; API pass/fail assertions do not use SQL. Frontend component tests use controlled network responses and native host substitutions. Android cases only pass after the actual Login screen and declared interactions render on an isolated emulator. Linux iOS checks are BLOCKED with a manual checklist.

The combined count contains different evidence layers and is not a full application coverage percentage. Instrumented Jest coverage is reported only for the selected JS/TS paths. Pass rate = PASS/(PASS+FAIL)×100; SKIP/BLOCKED excluded. Zero completed cases produces N/A. Failures, blocked required phases, broken collection/provisioning and cleanup problems return nonzero. A known verification-code logging defect is expected to remain an actual FAIL until an application change is separately reviewed. Business logic is never edited by the runner.

Default execution includes real verification-expiry/resend waits and a real 60-second simulated provider deadline. Performance stages run below the configured per-user limiter and default admission cap; no load targets an existing service. The emulator is stopped and its temporary user data deleted. MySQL is an owned randomly named container with tmpfs storage; no real/personal database is attached.

```sh
# Explicit exclusions are visible in reports
python3 testing/run_all.py --skip-ui --skip-slow

# Development subset; reports disclose incomplete API scope
python3 testing/run_all.py --api-select 'EXT or AUTH-001' --skip-slow
```

## Optional live AI

Use a dedicated key through `TRAINIQ_BLACKBOX_OPENAI_KEY`; do not put a key on a command line. Explicit live opt-in, a positive dollar budget and verified model prices/source are mandatory. Only one paid request may be forwarded. The relay bounds input conservatively by UTF-8 bytes plus envelope allowance, restricts the actual model to `gpt-5.4-mini` and the standard `default` service tier, disallows provider tools and HTTP redirects, caps the application's output allowance at 1800 tokens and checks the maximum estimated cost before forwarding. There are no automatic retries. Prompts are synthetic, and reply success is not an answer-quality assessment.

For example, after independently verifying current prices:

```sh
python3 testing/run_all.py --live-ai \
  --live-budget-usd 0.05 \
  --input-usd-per-million "$MODEL_INPUT_PRICE" \
  --output-usd-per-million "$MODEL_OUTPUT_PRICE" \
  --live-price-source 'official model page URL and verification date'
```

On 6 November 2026 the [official model page](https://developers.openai.com/api/docs/models/gpt-5.4-mini) lists standard text input $0.75/million and output $4.50/million. Reverify before a later paid run. The guard's conservative upper bound is not a claim of actual billed cost; usage-derived estimates, when available, are labeled separately.

Optional real SMTP delivery instructions are included in MANUAL_TEST_CHECKLIST.md. Default SMTP is a local sink, so no real user receives mail. Do not use production credentials/accounts for destructive checks.

## Report files

`TEST_SUMMARY.md`, `TEST_COVERAGE_MATRIX.md`, `ALL_TEST_CASES.csv`, `TEST_RESULTS.json`, `TEST_RESULTS.html`, `DEFECT_REPORT.md`, `PERFORMANCE_REPORT.md`, `MOBILE_TEST_REPORT.md`, `DATABASE_TEST_REPORT.md`, `SECURITY_TEST_REPORT.md`, `TEST_ENVIRONMENT.md`, `MANUAL_TEST_CHECKLIST.md`, `TM471B_SECTION_4_11.md`.

No screenshot, device execution, live-provider result or measurement is fabricated. Backend/app defects are retained with their original expectations. Infrastructure errors may be corrected and affected checks rerun, with rerun provenance retained in the reports.

## Affected-case reruns and retained attempts

Incremental reruns use the same owned environment and test code. They do not reexecute unchanged API/component/performance checks:

```sh
blackbox-tests/.venv/bin/python testing/run_additional.py \
  --report-dir testing/reports/EXISTING_TIMESTAMP --android --android-select UI-002
blackbox-tests/.venv/bin/python testing/refresh_reports.py testing/reports/EXISTING_TIMESTAMP
```

Prior JSON outcomes and supplemental attempts remain under `attempts/`. Consolidation keeps the latest executed outcome per case and preserves a previous executed pass if a later attempt could not start because of infrastructure. No unexecuted attempt is changed to PASS. Sources must match the original application digest. Actual timestamps, durations, provider mode and per-segment provenance are retained. A duplicate administrative live placeholder is retired when the original AI-005 case is actually executed.

Natural 24-hour expiry has a separate optional command in [mobile/README.md](mobile/README.md); it was not executed in this report. Missing application edit/delete features require implementation rather than additional test credentials.
