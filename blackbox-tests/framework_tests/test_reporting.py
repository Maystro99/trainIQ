"""Framework regressions, separate from TrainIQ API results."""
import json
import os
from pathlib import Path
import subprocess
import sys
import pytest

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(HERE))
from framework.privacy import Redactor
from framework.reporting import totals, write_reports


def test_zero_executed_never_has_success_rate():
    assert totals([{"status":"Blocked"},{"status":"Skip"}])["pass_rate_percent"] is None
    assert totals([])["actually_executed"] == 0


def test_report_redacts_real_secrets_and_escapes_untrusted_html(tmp_path):
    redactor = Redactor()
    secret = "unique-test-secret-A7!"
    redactor.register(secret)
    record = dict(id="FRAMEWORK-001",feature="<script>untrusted</script>",objective="secret "+secret,
        technique="regression",mode="fixture",input_data={"password":secret,"email":"synthetic@example.test"},
        expected_output="400",actual_output=[{"phase":"call","body":"echo "+secret}],
        status="Fail",duration_seconds=0.1,failure_explanation="expected 400",nodeid="example")
    metadata = {"application_source_sha256":"b"*64}
    summary = write_reports(tmp_path,[record],metadata,0.2,redactor)
    assert summary["Fail"] == 1 and summary["pass_rate_percent"] == 0
    files = list(tmp_path.iterdir())
    assert len(files) == 6
    for path in files:
        text = path.read_text()
        assert secret not in text and "synthetic@example.test" not in text
    page = (tmp_path/"BlackBox_Test_Report.html").read_text()
    assert "<script>untrusted</script>" not in page
    assert "&lt;script&gt;untrusted&lt;/script&gt;" in page
    result = json.loads((tmp_path/"BlackBox_Test_Results.json").read_text())
    assert result["environment"]["application_source_sha256"] == "b"*64


def run_plugin(tmp_path, source, selection=""):
    path = tmp_path/"test_synthetic_outcomes.py"
    path.write_text(source)
    result = tmp_path/"outcomes.json"
    script = '''
import json, sys
from types import SimpleNamespace
import pytest
from framework.plugin import ResultPlugin
from framework.privacy import Redactor
runtime=SimpleNamespace(evidence=[],redactor=Redactor())
plugin=ResultPlugin(runtime)
args=[sys.argv[1],"-q","-c","/dev/null","--tb=no"]
if sys.argv[3]: args += ["-k",sys.argv[3]]
code=pytest.main(args,plugins=[plugin])
with open(sys.argv[2],"w") as handle:
    json.dump({"exit":int(code),"records":list(plugin.records.values())},handle)
'''
    env = {**os.environ,"PYTHONPATH":str(HERE),"PYTEST_DISABLE_PLUGIN_AUTOLOAD":"1"}
    completed = subprocess.run([sys.executable,"-c",script,str(path),str(result),selection],env=env,
        capture_output=True,text=True,timeout=30)
    assert completed.returncode == 0, completed.stdout+completed.stderr
    return json.loads(result.read_text())


def test_pytest_outcomes_do_not_promote_skips_or_setup_errors(tmp_path):
    source = '''
import pytest
from framework.cases import Case, matrix
@pytest.fixture
def prerequisite(case):
    if case.id == "SETUP": raise RuntimeError("prerequisite unavailable")
    yield
    if case.id == "TEARDOWN": raise RuntimeError("cleanup failed")
@matrix([Case(name,"fixture",name,{},"fixture outcome") for name in ("PASS","FAIL","SKIP","BLOCKED","SETUP","TEARDOWN")])
def test_outcome(case,prerequisite):
    if case.id == "FAIL": assert False, "expected fixture failure"
    if case.id == "SKIP": pytest.skip("manual check")
    if case.id == "BLOCKED": pytest.skip("BLOCKED: no service")
'''
    result = run_plugin(tmp_path,source)
    assert result["exit"] == 1
    counts = totals(result["records"])
    assert (counts["Pass"],counts["Fail"],counts["Skip"],counts["Blocked"]) == (1,2,1,2)
    assert counts["actually_executed"] == 3


def test_deselected_cases_are_excluded_from_results(tmp_path):
    source = '''
from framework.cases import Case,matrix
@matrix([Case(name,"fixture",name,{},"pass") for name in ("ONE","TWO")])
def test_selected(case): pass
'''
    result = run_plugin(tmp_path,source,"ONE")
    assert result["exit"] == 0
    assert [r["id"] for r in result["records"]] == ["ONE"]
    assert totals(result["records"])["Blocked"] == 0
