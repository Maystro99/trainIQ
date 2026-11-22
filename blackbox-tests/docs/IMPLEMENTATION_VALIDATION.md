# Implementation and execution evidence

Final full run: `test-results/2026-11-06_17-25-11/` (6 November 2026, Asia/Bahrain). The folder timestamp denotes the start of provisioning. Reports are generated after execution/cleanup.

| Measure | Actual result |
| --- | ---: |
| Declared cases | 232 |
| Completed API cases (Pass + Fail) | 227 |
| Pass | 227 |
| Fail | 0 |
| Skip | 5 |
| Blocked | 0 |
| Pass rate | 227 / (227 + 0) × 100 = 100% |
| Real HTTP request/response observations, including prerequisite workflows | 1200 |
| Business method/path operations observed with 2xx | 20 of 20 |
| OPTIONS paths observed with 204 | 15 of 15 |
| Total provisioning/execution/cleanup wall time | 590.949203 seconds |
| Pytest execution time, rounded by pytest | 579.57 seconds |
| Runner exit code | 0 |

Counts describe this run only. Authentication/account preparation requests appear in HTTP evidence but are not additional test cases. All API checks use the unchanged backend and a disposable MySQL instance. SMTP and AI provider boundaries were simulated locally. The 37 simulated provider calls are not live OpenAI requests.

Skipped: AI-005 (live provider not selected), AUTH-013 (natural 24-hour expiry), PRO-105 (profile editing absent), PRG-006/PRG-007 (weight editing/deletion absent). Real 92-second verification-expiry and 31-second resend waits ran successfully.

## Findings

**DIAG-001 — verification code logging (High):** the separate backend-log diagnostic detected raw code logging during registration. Source: `backend/pkg/auth/sendEmail.go:16`. Reproduction: run a dedicated registration against the local SMTP sink; the isolated server logs `token: [REDACTED]` before email submission. No raw code/log is retained. This is a runtime diagnostic and source finding, separate from API assertion outcomes. Application business logic has not been modified; removing the log statement requires a separately reviewed application change.

No API assertion failure was found in the completed scope. This is not a security certification, external-delivery test, live AI-quality assessment, load test or mobile-device test.

## Framework validation, excluded from API counts

- Four framework regression tests passed: zero-execution statistics, output redaction/HTML escaping, actual pytest pass/fail/skip/blocked/setup/teardown classification, and deselection accounting.
- `--ai live --select AUTH-001` with `TRAINIQ_BLACKBOX_OPENAI_KEY` absent produced one Blocked case, no executed API case, N/A pass rate, all six reports and exit code 2. Evidence: `test-results/framework-verification/2026-11-06_17-32-07/`.
- The final healthy focused runner check completed AUTH-001 and NUT-003: two passed, no blocked cases, 230 deselected, exit 0. Evidence: `test-results/framework-verification/2026-11-06_17-33-27/`.
- The initial eight-case smoke test exposed a framework bug: the report counted deselected cases as blocked. Collection accounting was moved to the final selected item list and verified with a regression test before the full run. The original diagnostic artifacts are retained under `test-results/framework-verification/initial-selection-diagnostic/`; they are not the final evidence.
- Report formatting was improved after the full run. The six final artifacts were re-rendered from recorded results without changing outcomes or measured durations. Exported values already masked by the initial privacy renderer were not guessed or reconstructed.
- Python source compilation passed. Backend source has no git diff. The application source digest remained unchanged throughout execution. Temporary services and database were removed; the pre-existing MySQL/Adminer containers remained running.

Reproduce framework checks:

```sh
blackbox-tests/.venv/bin/python -m pytest blackbox-tests/framework_tests -q -c /dev/null -p no:cacheprovider
```
