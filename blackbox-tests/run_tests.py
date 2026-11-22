#!/usr/bin/env python3
"""One command provisions the unchanged backend, executes HTTP cases, reports and cleans up."""
import argparse
import importlib.metadata
import json
import os
from pathlib import Path
import subprocess
import signal
import sys
import time
import venv
from datetime import datetime
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent

def bootstrap():
    python = HERE/".venv"/"bin"/"python"
    if Path(sys.executable) != python:
        if not python.exists():
            print("Creating isolated Python test environment…",flush=True)
            venv.create(HERE/".venv",with_pip=True)
        check = subprocess.run([str(python),"-c","import pytest, requests, aiosmtpd"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        if check.returncode:
            print("Installing testing dependencies…",flush=True)
            subprocess.run([str(python),"-m","pip","install","-r",str(HERE/"requirements.txt")],check=True)
        os.execv(str(python),[str(python),str(Path(__file__).resolve()),*sys.argv[1:]])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ai",choices=("simulated","live"),default="simulated",help="Live mode requires TRAINIQ_BLACKBOX_OPENAI_KEY and makes real provider calls")
    parser.add_argument("--skip-slow",action="store_true",help="Explicitly skip real 92-second expiry and 31-second resend waits")
    parser.add_argument("--collect-only",action="store_true",help="List case IDs without starting services or writing execution results")
    parser.add_argument("--select",default="",help="pytest -k expression; reports disclose selected subset")
    parser.add_argument("--results-dir",type=Path,default=ROOT/"test-results")
    args = parser.parse_args()
    import pytest
    from framework.environment import Runtime, IsolatedEnvironment
    from framework.plugin import ResultPlugin
    from framework.reporting import write_reports
    runtime = Runtime(ai_mode=args.ai,skip_slow=args.skip_slow)
    plugin = ResultPlugin(runtime)
    pytest_args = [str(HERE/"tests"),"-c",str(HERE/"pytest.ini"),"-q","--tb=no","--show-capture=no"]
    if args.select:
        pytest_args += ["-k",args.select]
    if args.collect_only:
        return int(pytest.main(pytest_args+["--collect-only"],plugins=[plugin]))
    stamp = datetime.now(ZoneInfo("Asia/Bahrain")).strftime("%Y-%m-%d_%H-%M-%S")
    directory = args.results_dir/stamp
    directory.mkdir(parents=True,exist_ok=False)
    os.chmod(directory,0o700)
    def request_shutdown(signum,frame):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM,request_shutdown)
    started = time.monotonic()
    runtime.metadata["execution_started"] = datetime.now(ZoneInfo("Asia/Bahrain")).isoformat(timespec="seconds")
    env = IsolatedEnvironment(runtime)
    code = 3
    cleanup_errors = []
    print("Provisioning disposable local TrainIQ environment (existing .env and database are not used)…",flush=True)
    try:
        try:
            if args.ai == "live":
                raise RuntimeError("Legacy unbudgeted live mode is disabled. Use python3 testing/run_all.py --live-ai with an environment key, explicit request budget and verified model prices.")
            env.start()
            print(f"Backend ready: {runtime.base_url}; AI={args.ai}; SMTP=simulated local sink",flush=True)
        except Exception as exc:
            runtime.environment_error = runtime.redactor.text(str(exc))
            print("Environment BLOCKED: "+runtime.environment_error,flush=True)
        code = int(pytest.main(pytest_args,plugins=[plugin]))
    except KeyboardInterrupt:
        runtime.environment_error = "Execution interrupted; incomplete cases are Blocked"
        code = 130
    except Exception as exc:
        runtime.environment_error = "Runner error: "+runtime.redactor.text(str(exc))
        code = 3
    finally:
        cleanup_errors = env.close()
        runtime.metadata.update(environment_error=runtime.environment_error or None,
            diagnostics=runtime.diagnostics,selection=args.select or "all declared cases",slow_cases="explicitly skipped" if args.skip_slow else "enabled",
            pytest_exit_code=plugin.exit_status,collection_errors=plugin.errors)
        runtime.metadata["testing_libraries"] = {name:importlib.metadata.version(name) for name in ("pytest","requests","aiosmtpd")}
        records = list(plugin.records.values())
        if not records:
            # Infrastructure is an explicit blocked check, never a fabricated API pass.
            records = [dict(id="INFRA-001",feature="Infrastructure",objective="Collect and execute declared cases",
                input_data={},expected_output="Successful case collection",actual_output=[],status="Blocked",duration_seconds=0,
                failure_explanation=runtime.environment_error or "No cases collected; see collection_errors",technique="Environment validation",mode="Infrastructure",nodeid="")]
        summary = write_reports(directory,records,runtime.metadata,time.monotonic()-started,runtime.redactor)
        exit_code = code or (2 if runtime.environment_error or cleanup_errors or plugin.errors or summary["Blocked"] or not summary["actually_executed"] else 0)
        print(json.dumps({**summary,"exit_code":exit_code,"reports":str(directory)},indent=2),flush=True)
    return exit_code

if __name__ == "__main__":
    try:
        bootstrap()
    except (OSError,subprocess.SubprocessError) as exc:
        # Standard-library fallback: dependency bootstrap failure must also leave evidence.
        from framework.privacy import Redactor
        from framework.reporting import write_reports
        directory = ROOT/"test-results"/datetime.now(ZoneInfo("Asia/Bahrain")).strftime("%Y-%m-%d_%H-%M-%S")
        record = dict(id="INFRA-BOOTSTRAP",feature="Infrastructure",objective="Install testing prerequisites",input_data={},
            expected_output="Isolated Python dependencies available",actual_output=[],status="Blocked",duration_seconds=0,
            failure_explanation=type(exc).__name__+": testing dependencies could not be installed",technique="Environment validation",mode="Infrastructure",nodeid="")
        write_reports(directory,[record],{"environment_error":record["failure_explanation"],"timezone":"Asia/Bahrain"},0,Redactor())
        print("Dependency bootstrap BLOCKED; diagnostic reports: "+str(directory),file=sys.stderr)
        sys.exit(2)
    sys.exit(main())
