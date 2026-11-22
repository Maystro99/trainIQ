# Configuration

The default command creates and removes a fresh local environment. It does not read `backend/.env` or attach to an existing backend/database. Ports, database password, SMTP password, account passwords and local simulated-provider credential are generated in memory. No fixed credentials are stored in this repository.

| Setting | Default / use |
| --- | --- |
| `--ai simulated` | Local simulated Responses service; no OpenAI network calls |
| `--ai live` | Real OpenAI service; requires `TRAINIQ_BLACKBOX_OPENAI_KEY` |
| `TRAINIQ_BLACKBOX_OPENAI_KEY` | Explicit test-only provider key; environment variable only; never written to reports |
| `--skip-slow` | Explicitly skips 92-second verification expiry and 31-second resend waits |
| `--select EXPRESSION` | pytest `-k` selection; reports disclose selected subset |
| `--results-dir PATH` | Parent of timestamped reports; default repository `test-results/` |
| `--collect-only` | Lists declared cases; no backend, database or result claims |

The default mode deliberately has no arbitrary remote base-URL option: the suite includes account creation and writes, so it only targets the disposable environment it provisions. Existing MySQL/Adminer containers and real user data are left alone. No external test account configuration is required.

Prerequisites: Python with venv/pip, Go/toolchain compatible with `backend/go.mod`, CGO/C compiler, Docker daemon access, and availability of `mysql:8.0`. First run may need internet access to obtain Python packages, a Go toolchain/modules or the Docker image. Dependencies are pinned in `requirements.txt`; all six report formats are generated with the Python standard library. Missing/broken infrastructure produces Blocked evidence and a nonzero exit status.
