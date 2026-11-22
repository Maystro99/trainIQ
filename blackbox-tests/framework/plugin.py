import pytest
from datetime import datetime
from zoneinfo import ZoneInfo

class ResultPlugin:
    def __init__(self,runtime):
        self.runtime = runtime
        self.records = {}
        self.errors = []
        self.exit_status = None
        self.selected = 0

    def pytest_configure(self,config):
        config.trainiq_runtime = self.runtime

    def pytest_collection_finish(self,session):
        items = session.items
        seen = set()
        for item in items:
            case = item.callspec.params["case"]
            if case.id in seen:
                raise pytest.UsageError("Duplicate black-box case ID: "+case.id)
            seen.add(case.id)
            self.records[item.nodeid] = dict(id=case.id,feature=case.feature,objective=case.objective,
                input_data=case.inputs,expected_output=case.expected,technique=case.technique,
                mode=(("API + SIMULATED AI" if self.runtime.ai_mode == "simulated" else "API + LIVE OpenAI") if "or explicit live mode" in case.mode else case.mode),
                status="Blocked",duration_seconds=0.0,failure_explanation="Collected but not executed",actual_output=[],nodeid=item.nodeid)
        self.selected = len(items)

    def pytest_collectreport(self,report):
        if report.failed:
            self.errors.append(self.runtime.redactor.text(str(report.longrepr)))

    def pytest_runtest_logstart(self,nodeid,location):
        self.runtime.evidence = []
        self.records[nodeid]["execution_timestamp"] = datetime.now(ZoneInfo("Asia/Bahrain")).isoformat(timespec="milliseconds")

    def pytest_runtest_setup(self,item):
        self.runtime.phase = "setup"

    def pytest_runtest_call(self,item):
        self.runtime.phase = "call"

    def pytest_runtest_teardown(self,item,nextitem):
        self.runtime.phase = "teardown"

    @pytest.hookimpl(hookwrapper=True)
    def pytest_runtest_makereport(self,item,call):
        outcome = yield
        report = outcome.get_result()
        record = self.records[item.nodeid]
        record["duration_seconds"] += report.duration
        if report.failed:
            # Never store raw pytest tracebacks/local variables in evidence.
            explanation = str(call.excinfo.value) if call.excinfo else "pytest phase failed"
            record.update(status="Fail" if report.when != "setup" else "Blocked",
                          failure_explanation=self.runtime.redactor.text(f"{report.when}: {explanation}"))
        elif report.skipped:
            reason = str(call.excinfo.value) if call.excinfo else "Skipped by pytest"
            if record["status"] != "Fail":
                record.update(status="Blocked" if "BLOCKED:" in reason else "Skip",
                    failure_explanation=self.runtime.redactor.text(reason))
        elif report.when == "call" and record["status"] not in {"Fail","Skip"}:
            record.update(status="Pass",failure_explanation="")
        if report.when == "teardown":
            record["actual_output"] = list(self.runtime.evidence)
            record["duration_seconds"] = round(record["duration_seconds"],6)

    def pytest_sessionfinish(self,session,exitstatus):
        self.exit_status = int(exitstatus)
