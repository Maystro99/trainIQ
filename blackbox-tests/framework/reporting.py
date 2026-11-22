"""Dependency-free reports derived only from collected cases and pytest outcomes."""
import csv
import html
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

STATUSES = ("Pass","Fail","Skip","Blocked")

def totals(records):
    counts = {status:sum(r["status"] == status for r in records) for status in STATUSES}
    completed = counts["Pass"] + counts["Fail"]
    return {"total":len(records),**counts,"actually_executed":completed,
            "pass_rate_percent":round(100*counts["Pass"]/completed,2) if completed else None,
            "pass_rate_calculation":f"{counts['Pass']} / ({counts['Pass']} + {counts['Fail']}) × 100; Skip and Blocked excluded",
            "cases_with_http_evidence":sum(bool(r.get("actual_output")) for r in records)}

def compact(value,maximum=500):
    value = json.dumps(value,ensure_ascii=False,default=str)
    return value if len(value)<=maximum else value[:maximum]+"… [full value in JSON]"

def cell(value):
    return str(value).replace("|","\\|").replace("\n","<br>")

def markdown_table(records, results=True):
    if results:
        rows = ["| ID | Feature / objective | Input | Expected | Actual / reason | Status | Duration (s) |",
                "| --- | --- | --- | --- | --- | --- | ---: |"]
        for r in records:
            actual = "; ".join(f"{e.get('method','')} {e.get('path','')}: {e.get('status',e.get('transport_error',''))}" for e in r.get("actual_output",[]) if e.get("phase") == "call")
            if not actual:
                actual = "No case HTTP observation"
            actual += ("; " + r["failure_explanation"]) if r["failure_explanation"] else ""
            rows.append("| " + " | ".join(cell(x) for x in (r["id"],r["feature"]+": "+r["objective"],compact(r["input_data"],160),r["expected_output"],actual,r["status"],f"{r['duration_seconds']:.3f}")) + " |")
    else:
        rows = ["| ID | Feature / objective | Technique / mode | Input | Expected output |","| --- | --- | --- | --- | --- |"]
        for r in records:
            rows.append("| " + " | ".join(cell(x) for x in (r["id"],r["feature"]+": "+r["objective"],r["technique"]+" / "+r["mode"],compact(r["input_data"],200),r["expected_output"]))+" |")
    return "\n".join(rows)

def write_reports(directory, records, metadata, duration, redactor):
    directory = Path(directory)
    directory.mkdir(parents=True,exist_ok=True)
    records = redactor.clean(records)
    metadata = redactor.clean(metadata)
    from .cases import ROUTES
    expected_operations = {(method,path) for path,methods in ROUTES.items() for method in methods}
    successful = {(entry.get("method"),entry.get("path")) for record in records for entry in record.get("actual_output",[]) if 200 <= entry.get("status",0) < 300}
    metadata["route_coverage"] = {"declared_business_operations":len(expected_operations),
        "business_operations_observed_with_2xx":len(expected_operations & successful),
        "successful_operations":[f"{method} {path}" for method,path in sorted(expected_operations & successful)],
        "missing_successful_operations":[f"{method} {path}" for method,path in sorted(expected_operations-successful)],
        "options_paths_observed_with_204":sorted({entry.get("path") for record in records for entry in record.get("actual_output",[]) if entry.get("method") == "OPTIONS" and entry.get("status") == 204})}
    summary = totals(records)
    generated = datetime.now(ZoneInfo("Asia/Bahrain")).isoformat(timespec="seconds")
    payload = {"project":"TrainIQ", "report_generated":generated,"environment":metadata,
               "summary":summary,"duration_seconds":round(duration,6),"tests":records}
    (directory/"BlackBox_Test_Results.json").write_text(json.dumps(payload,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    fields = ["id","feature","objective","technique","mode","input_data","expected_output","actual_output","status","duration_seconds","failure_explanation","nodeid"]
    with (directory/"BlackBox_Test_Results.csv").open("w",newline="",encoding="utf-8") as handle:
        writer = csv.DictWriter(handle,fieldnames=fields,extrasaction="ignore")
        writer.writeheader()
        for record in records:
            row = {key:(json.dumps(record[key],ensure_ascii=False) if isinstance(record.get(key),(dict,list)) else record.get(key,"")) for key in fields}
            # Prevent spreadsheet formula interpretation for arbitrary response text.
            row = {key:("'"+value if isinstance(value,str) and value.startswith(("=","+","-","@")) else value) for key,value in row.items()}
            writer.writerow(row)
    failures = [r for r in records if r["status"] == "Fail"]
    blocked = [r for r in records if r["status"] == "Blocked"]
    skipped = [r for r in records if r["status"] == "Skip"]
    rate = "N/A (no completed tests)" if summary["pass_rate_percent"] is None else f"{summary['pass_rate_percent']:.2f}%"
    statistics = (f"Declared cases: **{summary['total']}**. Actually executed to a Pass/Fail outcome: **{summary['actually_executed']}**. "
        f"Pass: **{summary['Pass']}**; Fail: **{summary['Fail']}**; Skip: **{summary['Skip']}**; Blocked: **{summary['Blocked']}**.\n\n"
        f"Pass rate: **{rate}** = {summary['pass_rate_calculation']}. Total wall time: **{duration:.3f} s**, including provisioning, waits and cleanup. "
        "Per-case durations include setup/call/teardown and intentional pacing; these are not server performance benchmarks.")
    limits = ("This run tests HTTP interfaces of the actual Go backend against an isolated MySQL database. "
        "API outcomes are checked through HTTP, never SQL table assertions. SELECT 1 is used solely for database startup readiness. "
        "Verification codes come from the local SMTP sink's HTTP mailbox. Email delivery to real providers, physical-device behavior, "
        "24-hour session expiry, SQLite startup snapshots, and database failover are outside this automated evidence. "
        "The application has no profile update or log update/delete operations. Simulated AI results establish boundary handling, "
        "not live OpenAI integration or response quality. Existing native tests use controlled responses and are separate from this run.")
    diagnostic = metadata.get("diagnostics",{})
    findings = []
    for r in failures:
        evidence = [e for e in r["actual_output"] if e.get("phase") == "call"]
        findings.append(f"- **{r['id']} — {r['objective']}**: {r['failure_explanation']}. Reproduce in an isolated environment using the sanitized HTTP sequence in JSON for this ID. Expected: {r['expected_output']}. Last observations: {compact(evidence[-3:],800)}. Classification: application behavior or unresolved expectation; inspect evidence before changing business logic.")
    if diagnostic.get("verification_code_logged"):
        findings.append("- **DIAG-001 — Verification code exposed in backend logs (High).** A separate runtime log diagnostic detected the pattern `token: [REDACTED]` during SMTP verification. This is not an API test outcome. Reproduce by registering a synthetic account against the local SMTP sink and inspecting the isolated process log; `backend/pkg/auth/sendEmail.go:16` logs the raw code. Code values and raw logs are not retained. Remove the code logging in a separately reviewed application fix and restrict log access.")
    if not findings:
        findings.append("No defect was established by the executed checks. This does not prove that untested behavior is correct.")
    findings_text = "\n".join(findings)
    pending_text = "\n".join(f"- {r['id']}: {r['failure_explanation']}" for r in skipped+blocked) or "None."
    env_text = "\n".join(f"- **{cell(k)}**: {compact(v,800)}" for k,v in metadata.items())
    (directory/"BlackBox_Test_Summary.md").write_text(
        f"# TrainIQ Automated Black-Box Test Summary\n\nGenerated: {generated} (Asia/Bahrain).\n\n{statistics}\n\n## Environment\n\n{env_text}\n\n## Findings and evidence\n\n{findings_text}\n\n## Skipped and blocked cases\n\n{pending_text}\n\n## Limitations\n\n{limits}\n",encoding="utf-8")
    (directory/"BlackBox_Test_Cases.md").write_text(
        "# TrainIQ Black-Box Test Inventory\n\nEach parameterized case has a unique ID. Expectations are declared before execution. "
        "Synthetic credentials are redacted; concrete non-secret measurements and HTTP evidence are retained in JSON.\n\n"+markdown_table(records,False)+"\n",encoding="utf-8")
    discussion = ("Failed cases are retained as observed outcomes; application business logic was not modified to obtain passing results. "
        "Blocked cases denote unmet prerequisites or infrastructure failures. Skipped cases identify unsupported features, explicitly excluded integrations or manual checks. "
        "No unexecuted case is counted as passed. The failure count concerns automated case outcomes and must not be interpreted as a count of distinct defects.")
    academic = f"""# 4.11 Testing

## 4.11.1 Black-Box Testing Approach

The purpose of testing was to assess the externally observable behavior of TrainIQ against the implemented REST API contract. Repository analysis identified 15 registered paths and 20 business method/path combinations. The suite sends HTTP requests to the unchanged Go backend and compares actual status codes, JSON structures, returned values and persistent user-visible behavior with predefined expectations. No internal Go functions are invoked and database contents are not used as test oracles.

Equivalence partitioning covers valid and invalid credentials, goals, activity levels and payload formats. Boundary value analysis covers numerical storage limits, age, password byte lengths, message lengths and pagination. Decision tables relate activity level to training frequency. State transitions cover verification, logout, session replacement and exercise-set retry behavior. End-to-end workflows establish registration, authentication, profile/plan generation, logging and persistence after reauthentication. Nutrition cases use fixed independently worked arithmetic rather than calling application calculation helpers; the derivations are recorded in `blackbox-tests/docs/NUTRITION_ORACLES.md`.

## 4.11.2 Testing Environment

Execution timestamp: {generated}. All reported dates use Asia/Bahrain; application log dates use UTC.

{env_text}

A fresh disposable MySQL instance, dedicated accounts and randomly assigned local ports isolate the run from existing users. The backend runs from an empty temporary working directory so that the existing application `.env` is not loaded. Generated test credentials and session values are redacted. The SMTP service is a simulated delivery boundary. AI mode is recorded above and must be preserved when citing results.

## 4.11.3 Black-Box Test Cases

The following table records every collected case, declared input, expected output and actual result. Complete sanitized request/response sequences are available in `BlackBox_Test_Results.json` and CSV. Preparation requests are labeled separately from case requests where applicable.

{markdown_table(records)}

## 4.11.4 Testing Results

{statistics}

The denominator excludes skipped and blocked cases. A test counts as executed in these statistics only when it reaches a Pass or Fail outcome. Partial preparation requests for blocked cases are retained as evidence but do not constitute completed tests. HTML charts derive solely from these counts. No prior report's results are included in the current statistics.

## 4.11.5 Discussion of Results

{discussion}

{findings_text}

{limits}

Cases requiring additional work:

{pending_text}

## 4.11.6 Testing Summary

The generated artifacts provide repeatable evidence for the implemented API scope. Re-run `python3 blackbox-tests/run_tests.py` from the repository root to create a fresh timestamped result directory. Remaining work includes the explicitly skipped or blocked cases above and independent mobile-device validation. These observations do not establish production capacity, absence of all security defects, or external-provider response quality.
"""
    (directory/"TM471B_Section_4_11.md").write_text(academic,encoding="utf-8")
    e = lambda value: html.escape(str(value),quote=True)
    groups = defaultdict(list)
    for r in records:
        groups[r["feature"]].append(r)
    colors = {"Pass":"#16845b","Fail":"#c03440","Skip":"#946200","Blocked":"#606c85"}
    bars = "".join(f'<div class="bar-row"><span>{status}</span><div class="bar" style="width:{100*summary[status]/max(summary["total"],1):.3f}%;background:{colors[status]}"></div><b>{summary[status]}</b></div>' for status in STATUSES)
    sections = []
    for feature,feature_records in groups.items():
        rows = []
        for r in feature_records:
            evidence = e(json.dumps(r["actual_output"],ensure_ascii=False,indent=2))
            observed = "; ".join(f"{item.get('method')} {item.get('path')}: {item.get('status',item.get('transport_error',''))}" for item in r["actual_output"][-3:]) or "No HTTP observation"
            rows.append(f'<tr><td><b>{e(r["id"])}</b><br>{e(r["objective"])}<br><small>{e(r["technique"])}<br>{e(r["mode"])}</small></td><td><pre>{e(compact(r["input_data"],1000))}</pre></td><td>{e(r["expected_output"])}</td><td><span class="status" style="color:{colors[r["status"]]}">{r["status"]}</span><br>{r["duration_seconds"]:.3f} s<br>{e(r["failure_explanation"])}<p>{e(observed)}</p><details><summary>Sanitized HTTP evidence ({len(r["actual_output"])} observations)</summary><pre>{evidence}</pre></details></td></tr>')
        fc = totals(feature_records)
        sections.append(f'<section><h2>{e(feature)}</h2><p>{fc["Pass"]} pass · {fc["Fail"]} fail · {fc["Skip"]} skip · {fc["Blocked"]} blocked</p><table><thead><tr><th>Case / objective</th><th>Input</th><th>Expected output</th><th>Actual result and evidence</th></tr></thead><tbody>{"".join(rows)}</tbody></table></section>')
    document = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TrainIQ Black-Box Test Report</title><style>
body{{font:14px/1.5 system-ui,sans-serif;color:#182537;background:#f1f4f8;margin:0}} main{{max-width:1440px;margin:28px auto;padding:32px;background:white}} h1{{font-size:32px;margin-bottom:4px}} h2{{margin-top:28px}} .subtitle,small{{color:#56667b}} .cards{{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}} .card{{background:#edf2f8;padding:16px 24px;border-radius:8px}} .card b{{display:block;font-size:26px}} table{{border-collapse:collapse;width:100%;table-layout:fixed}} th,td{{padding:12px;border:1px solid #d5dfeb;text-align:left;vertical-align:top;overflow-wrap:anywhere}} th{{background:#eaf0f7}} th:first-child{{width:24%}} pre{{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px;margin:0}} .status{{font-weight:700}} .bar-row{{display:flex;align-items:center;gap:12px;margin:8px 0}} .bar-row span{{width:70px}} .bar{{height:22px;min-width:0}} details{{margin-top:8px}} .notice{{padding:16px;background:#fff7df;border-left:4px solid #a67a11}} @media print{{body{{background:white}} main{{margin:0;padding:0}} details>pre{{display:block}} details{{display:block}} thead{{display:table-header-group}} tr{{break-inside:avoid}} section{{break-before:auto}} h2{{break-after:avoid}} .cards{{gap:6px}} .card{{padding:8px}} @page{{size:A4 landscape;margin:12mm}} }}</style></head><body><main><header><p class="subtitle">Arab Open University · TM471B · Chapter 4, Section 4.11</p><h1>TrainIQ Automated Black-Box Test Report</h1><p>{e(generated)} · HTTP API · {e(metadata.get("ai","unknown AI mode"))}</p></header><div class="cards">{''.join(f'<div class="card">{e(label)}<b>{e(value)}</b></div>' for label,value in [("Total",summary["total"]),("Executed",summary["actually_executed"]),*[(s,summary[s]) for s in STATUSES],("Pass rate",rate),("Wall time",f"{duration:.3f} s")])}</div><p>{e(summary["pass_rate_calculation"])}</p><div class="notice">{e(limits)}</div><h2>Results chart</h2>{bars}<h2>Actual environment</h2><pre>{e(json.dumps(metadata,ensure_ascii=False,indent=2))}</pre><h2>Findings and limitations</h2><pre>{e(findings_text)}</pre>{''.join(sections)}<footer><p>Generated from actual pytest outcomes and sanitized HTTP observations. Complete JSON and CSV accompany this report. Expand evidence for screen review; evidence is included when printing.</p></footer></main></body></html>'''
    (directory/"BlackBox_Test_Report.html").write_text(document,encoding="utf-8")
    return summary
