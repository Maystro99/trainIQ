import csv,html,json,shutil
from datetime import datetime
from zoneinfo import ZoneInfo
from collections import Counter,defaultdict
from pathlib import Path
from .evidence import now

ROOT=Path(__file__).resolve().parents[2]
STATUSES=('PASS','FAIL','SKIP','BLOCKED')

def summary(records):
    counts={s:sum(r['status']==s for r in records) for s in STATUSES}
    denominator=counts['PASS']+counts['FAIL']
    return {'total':len(records),**counts,'executed':denominator,'pass_rate_percent':round(100*counts['PASS']/denominator,2) if denominator else None,
            'calculation':f"{counts['PASS']} / ({counts['PASS']} + {counts['FAIL']}) × 100; SKIP and BLOCKED excluded"}

def text(value):return json.dumps(value,ensure_ascii=False,default=str)
def cell(value):return str(value).replace('|','\\|').replace('\n','<br>')
def observed(record):
    if record.get('failure_explanation'):return record['failure_explanation']
    value=record['actual_output']
    if isinstance(value,list):
        calls=[entry for entry in value if isinstance(entry,dict) and 'method' in entry]
        if calls:
            return '; '.join(f"{entry['method']} {entry.get('path')}: {entry.get('status',entry.get('transport_error'))}" for entry in calls[-3:])
    if isinstance(value,dict) and 'observation' in value:
        value=value['observation']
        if isinstance(value,dict):value={k:v for k,v in value.items() if k not in {'actions','raw_samples'}}
    result=text(value)
    return result if len(result)<=260 else result[:260]+'… (full evidence in JSON)'

def table(records):
    lines=['| ID | Feature / objective | Input / steps | Expected | Actual / reason | Status |','| --- | --- | --- | --- | --- | --- |']
    for r in records:
        inputs=text(r['input_data'])
        if len(inputs)>140:inputs=inputs[:140]+'…'
        lines.append('| '+' | '.join(cell(v) for v in (r['id'],r['feature']+': '+r['objective'],inputs,r['expected_output'],observed(r),r['status']))+' |')
    return '\n'.join(lines)

def generate(results,metadata):
    directory=results.directory;records=results.runtime.redactor.clean(results.records)
    for index,record in enumerate(records):
        record['evidence_location']=f'TEST_RESULTS.json#/tests/{index}'
        timestamp=record.get('execution_timestamp')
        if timestamp:
            try:record['execution_timestamp']=datetime.fromisoformat(timestamp.replace('Z','+00:00')).astimezone(ZoneInfo('Asia/Bahrain')).isoformat(timespec='milliseconds')
            except ValueError:pass
    metadata=results.runtime.redactor.clean(metadata);stats=summary(records)
    layers=defaultdict(list)
    for r in records:layers[r['mode'].split(' / ')[0]].append(r)
    layer_stats={name:summary(rows) for name,rows in layers.items()}
    data=dict(project='TrainIQ',generated_at=now(),summary=stats,by_evidence_layer=layer_stats,environment=metadata,artifacts=results.artifacts,tests=records)
    data=results.runtime.redactor.clean(data)
    (directory/'TEST_RESULTS.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
    fields=['id','feature','objective','input_data','expected_output','actual_output','status','execution_timestamp','duration_seconds','evidence_location','mode','failure_explanation']
    with (directory/'ALL_TEST_CASES.csv').open('w',newline='',encoding='utf-8') as f:
        writer=csv.DictWriter(f,fieldnames=fields,extrasaction='ignore');writer.writeheader()
        for r in records:
            row={k:(text(r.get(k)) if isinstance(r.get(k),(list,dict)) else r.get(k,'')) for k in fields}
            writer.writerow({k:('\''+v if isinstance(v,str) and v.startswith(('=','+','-','@')) else v) for k,v in row.items()})
    counts='\n'.join(f'- **{k}**: {v}' for k,v in stats.items())
    layer_table='| Evidence layer | Total | PASS | FAIL | SKIP | BLOCKED |\n| --- | ---: | ---: | ---: | ---: | ---: |\n'+'\n'.join('| '+' | '.join(str(x) for x in (name,s['total'],s['PASS'],s['FAIL'],s['SKIP'],s['BLOCKED']))+' |' for name,s in layer_stats.items())
    defects=[]
    for r in records:
        if r['status']!='FAIL':continue
        is_log=r['id']=='SEC-LOG-001'
        is_history=r['id']=='SEC-HISTORY-001'
        defect_id='DEF-001' if is_log else ('DEF-002' if is_history else 'DEF-'+r['id'])
        title='Verification codes are written to backend logs' if is_log else ('Historical hardcoded MySQL root password' if is_history else r['objective'])
        component='Backend SMTP sender (backend/pkg/auth/sendEmail.go)' if is_log else ('Git history of backend/docker-compose.yml' if is_history else r['feature'])
        reproduction='Run python3 testing/run_all.py; inspect SEC-LOG-001 and environment.diagnostics.verification_code_logged; confirm the raw token log call at backend/pkg/auth/sendEmail.go:16. The detector discards code values.' if is_log else ('Run python3 testing/run_all.py; inspect SEC-HISTORY-001 and artifacts.historical_secret_scan. The historical Compose blob is 66d5dd342ca6a5b7263432bb9ec56c66f296f118, line 7; the scanner emits locations only.' if is_history else cell(text(r['input_data'])))
        defects.append(f"## {defect_id} — {title}\n\nAffected component: {component}. Severity: {'High' if is_log else ('Medium — historical database credential literal; current validity not assessed' if is_history else 'Requires triage from retained evidence')}.\n\nReproduction: {reproduction}.\n\nExpected: {r['expected_output']}. Actual: {r['failure_explanation'] or cell(text(r['actual_output']))}.\n\nEvidence: `{r['evidence_location']}`.\n\nRecommended remediation: "+('Remove `log.Println("token:", token)` in `backend/pkg/auth/sendEmail.go:16`; restrict existing log access and retention; add a regression that asserts no code emission. Proposed change only: production source has not been modified.' if is_log else ('Rotate/revoke the historical database password if it was ever used outside disposable development. Current Compose configuration already uses environment substitution. Review authorized history cleanup separately; do not silently rewrite Git history. See artifacts.historical_secret_scan for locations; candidate values are withheld.' if is_history else 'Review the observed assertion and component behavior; reproduce in the isolated environment before proposing an application change. No expected value was relaxed to produce a pass.'))+'\n')
    passing={r['id'] for r in records if r['status']=='PASS'}
    resolved=sorted({attempt['superseded']['id'] for attempt in results.artifacts.get('prior_case_attempts',[])
                     if attempt.get('superseded',{}).get('status')=='FAIL' and attempt['superseded']['id'] in passing})
    defect_text='\n'.join(defects) or 'No currently failing cases. This does not establish absence of defects.'
    if resolved:
        defect_text+='\n\nPreviously failing cases now pass: '+', '.join(resolved)+'. Original failures and rerun provenance are retained in `TEST_RESULTS.json` under `artifacts.prior_case_attempts`.'
    (directory/'DEFECT_REPORT.md').write_text('# TrainIQ defects\n\n'+defect_text+'\n\nAny application correction requires a separately reviewed change. Test infrastructure corrections do not change application behavior.\n')
    env_text='```json\n'+json.dumps(metadata,indent=2,ensure_ascii=False)+'\n```'
    (directory/'TEST_ENVIRONMENT.md').write_text('# Actual testing environment\n\n'+env_text+'\n\nApplication secrets and credentials are not retained. SQL observations are integration checks, not API black-box oracles. All timestamps use Asia/Bahrain unless a framework supplied an explicit UTC timestamp. Per-case frontend timestamps identify the suite start where the framework does not expose individual start time.\n')
    skipped=[r for r in records if r['status'] in ('SKIP','BLOCKED')]
    (directory/'TEST_SUMMARY.md').write_text('# TrainIQ comprehensive test summary\n\n'+counts+'\n\n'+layer_table+'\n\nThe combined count aggregates heterogeneous checks; it is not an application coverage percentage. API, SQL integration, controlled-response component tests and real UI journeys are separate layers. Prior black-box reports are preserved and not included.\n\n## Defects\n\n'+defect_text+'\n\n## Remaining work\n\n'+table(skipped)+'\n')
    matrix=(ROOT/'testing/reports/TEST_COVERAGE_MATRIX.md').read_text()
    feature_rows=defaultdict(list)
    for record in records:feature_rows[record['feature']].append(record)
    feature_table='| Feature / layer | PASS | FAIL | SKIP | BLOCKED | Evidence IDs |\n| --- | ---: | ---: | ---: | ---: | --- |\n'+'\n'.join('| '+' | '.join(str(v) for v in (feature,*[summary(rows)[status] for status in STATUSES],', '.join(r['id'] for r in rows[:12])+(' … see CSV' if len(rows)>12 else '')))+' |' for feature,rows in feature_rows.items())
    screen_cases={'Login':['UI-001','UI-002','UI-003','UI-004','UI-005','UI-006'],'Register':['UI-001','UI-004'],'Verify':['UI-001'],'CreateProfile':['UI-001'],'Home':['UI-001','UI-002'],'Plan':['UI-001','UI-006'],'Exercises':['UI-006'],'Progress':['UI-001','UI-002'],'AICoach':['UI-003'],'Profile':['UI-001','UI-005']}
    by_id={r['id']:r for r in records}
    screen_table='| Registered screen | Actual Android scenario evidence |\n| --- | --- |\n'+'\n'.join('| '+name+' | '+', '.join(ident+': '+by_id.get(ident,{}).get('status','NOT SELECTED') for ident in ids)+' |' for name,ids in screen_cases.items())
    (directory/'TEST_COVERAGE_MATRIX.md').write_text('# Actual TrainIQ coverage matrix\n\n'+feature_table+'\n\n## Registered mobile screens\n\n'+screen_table+'\n\nScreen visits do not establish every interaction, device or platform combination. Native component/navigation checks remain a distinct controlled-response layer. The full case inventory is ALL_TEST_CASES.csv.\n\n## Actual evidence layers\n\n'+layer_table+'\n\n## Failed, skipped and blocked cases\n\n'+table([r for r in records if r['status']!='PASS'])+'\n\n## Original scope and remaining limits\n\n'+matrix+'\n')
    db=[r for r in records if r['id'].startswith(('DB-','REL-'))]
    (directory/'DATABASE_TEST_REPORT.md').write_text('# Database and reliability testing\n\nThese are explicitly labeled integration checks. SQL is permitted only against the container created and owned by this run. MySQL contains 13 implemented tables. SQLite is a startup snapshot, not continuous synchronization or an API failover store. No personal/production database is queried. Legacy duplicate/orphan upgrade combinations are not exhaustively covered.\n\n'+table(db)+'\n')
    mobile=[r for r in records if r['mode'].startswith(('REACT NATIVE','ANDROID UI','IOS'))]
    screenshot='\n\n![Actual Android Login screen](evidence/ANDROID_LOGIN.png)\n' if (directory/'evidence/ANDROID_LOGIN.png').exists() else ''
    (directory/'MOBILE_TEST_REPORT.md').write_text('# Mobile testing\n\nComponent/navigation tests render the actual app with controlled responses and native host substitutions. They are not device E2E tests. Android UI cases interact with UIAutomator on a separate temporary emulator when a compatible runtime starts; only completed actual journeys count as PASS. No iOS simulator is claimed on Linux.\n\n'+table(mobile)+'\n\n## Instrumented component coverage\n\n```json\n'+json.dumps(results.artifacts.get('component_coverage',{}).get('total',{}),indent=2)+'\n```\n\nThese percentages concern instrumented JS/TS paths, not full application/device/external-service coverage.\n'+screenshot)
    sec=[r for r in records if r['feature']=='Security']
    (directory/'SECURITY_TEST_REPORT.md').write_text('# Local non-destructive security checks\n\nNo penetration/load request targeted production. Secret scanning emits only locations and types, never candidate values. Current tracked text and reachable Git-history blob scans are distinct. History scanning is bounded to blobs <=2 MB and selected high-confidence patterns; neither scan covers every possible secret format or validates a credential. HTTPS termination and deployed settings are not certified. Verification-code logging is assessed as an actual failing log-security check.\n\n'+table(sec)+'\n\n## Secret scan\n\n```json\n'+json.dumps({'current':results.artifacts.get('secret_scan',{}),'history':results.artifacts.get('historical_secret_scan',{})},indent=2)+'\n```\n')
    perf=results.artifacts.get('performance',[])
    perf_table='| Users | Requests | Mean ms | Median ms | p95 ms | Error % | RPS |\n| ---: | ---: | ---: | ---: | ---: | ---: | ---: |\n'+'\n'.join(f"| {s['users']} | {s['requests']} | {s['average_ms']:.3f} | {s['median_ms']:.3f} | {s['p95_ms']:.3f} | {s['error_rate_percent']:.2f} | {s['requests_per_second']:.3f} |" for s in perf)
    criteria=(ROOT/'testing/reports/PERFORMANCE_ACCEPTANCE_CRITERIA.md').read_text()
    (directory/'PERFORMANCE_REPORT.md').write_text(criteria+'\n\n## Measured results\n\n'+perf_table+'\n\nRaw request timings are in TEST_RESULTS.json artifacts.performance. Loopback, shared-host activity, the temporary Android emulator and small samples limit generalization. No external AI response time, production capacity or device rendering benchmark is claimed.\n')
    manual=(ROOT/'blackbox-tests/docs/MANUAL_MOBILE_TESTS.md').read_text()
    unblock=(ROOT/'testing/mobile/README.md').read_text()
    (directory/'MANUAL_TEST_CHECKLIST.md').write_text('Manual human observations are unexecuted unless separately recorded. Related Android automation is reported independently and does not constitute manual evaluation.\n\n'+manual+'\n\n'+unblock+'\n\n## Optional real email\n\nUse a separate test mailbox you control, configure SMTP_* for a dedicated test backend, register only a synthetic account and inspect delivery in that mailbox. Do not forward mail to real users. Verify sender identity, delivery/spam placement and code expiry separately; the local SMTP sink does not establish internet delivery. Do not retain the verification code, SMTP password or mailbox personal data in evidence.\n')
    representative=[]
    for prefix in ('AUTH-001','REG-104','PRO-101','NUT-003','WOR-104','PRG-002','AI-001','AI-005','AI-CONFIG-001','EXT-007','EXT-001','DB-001','DB-009','DB-011','REL-001','REL-002','REL-003','SEC-LOG-001','PERF-001','PERF-002','UI-001','UI-002','UI-003','UI-004','UI-005','UI-006'):
        representative.extend(r for r in records if r['id']==prefix)
    academic_env='| Component | Actual configuration |\n| --- | --- |\n'+'\n'.join('| '+cell(name)+' | '+cell(value)+' |' for name,value in [
        ('Operating system',metadata.get('platform')),('Backend',metadata.get('go')),('Python',metadata.get('python')),
        ('Primary database',metadata.get('database')),('SQLite',metadata.get('sqlite')),('SMTP',metadata.get('smtp_boundary')),
        ('AI service','Local simulated provider; supplementary live result is identified by AI-005 provenance'),
        ('Frontend toolchain',metadata.get('frontend_toolchain','See package manifest and TEST_ENVIRONMENT.md')),
        ('Hardware',str(metadata.get('cpu_logical_count'))+' logical CPUs; RAM '+str(metadata.get('ram_total_kib'))),
        ('Android',str(results.artifacts.get('android_environment',{}))),('iOS','No compatible simulator on Linux')])
    academic=f'''# 4.11 Testing

## 4.11.1 Black-Box Testing Approach

Testing assessed TrainIQ through its implemented interfaces using equivalence partitioning, boundary value analysis, decision tables, positive and negative cases, state transitions, concurrency and complete user workflows. The existing HTTP suite was extended rather than duplicated. The repository contains 15 registered API paths, 20 business method/path operations and ten mobile screens. QUERY is the implemented read method. Expected status codes, response structures and independent nutrition calculations were declared from the current contract before execution.

API tests use real HTTP requests and synthetic users. Direct SQL checks are a separate integration layer for schemas, constraints, transactions, snapshots and failure recovery; they are not presented as black-box API evidence. Node, Go and React Native outcomes are separate layers when execution prerequisites are met. Controlled-response component tests are distinguished from actual emulator UI journeys and manual checks. No production application source was changed to obtain passing results.

## 4.11.2 Testing Environment

{academic_env}

Complete per-phase environment, source integrity and rerun provenance are retained in TEST_ENVIRONMENT.md and TEST_RESULTS.json.

Disposable MySQL, local SMTP and a simulated AI boundary provide repeatable deterministic tests. SQLite is evaluated through its actual optional startup snapshot. Live external integration is opt-in and is not inferred from simulated replies. Temporary resources are owned by the test runner and existing application data and historical reports are preserved.

## 4.11.3 Test Cases

The representative cases below illustrate the test design and observed outcomes. Empty input objects indicate the documented default fixture; complete HTTP payloads are retained in JSON. The default profile is age 30, male, 180 cm, 80 kg, body-fat input 0, target 75 kg, weight-loss goal, moderate activity, three days/week and gym training. Nutrition oracles are worked independently in blackbox-tests/docs/NUTRITION_ORACLES.md. ALL_TEST_CASES.csv and TEST_RESULTS.json contain every collected case, declared input/steps, expected and actual result, status, execution timestamp and evidence location.

{table(representative)}

## 4.11.4 Testing Results

{counts}

{layer_table}

Pass rate excludes skipped and blocked cases. The combined figure aggregates different evidence layers and is not a full application coverage estimate. No skipped, blocked or unexecuted scenario is counted as passed. Duration fields are observed framework/client timings, not invented performance measurements.

## 4.11.5 Discussion of Results

{defect_text}

Local simulated AI success verifies boundary handling, persistence and response parsing, not coaching accuracy or live service quality. SMTP capture verifies the application's verification protocol, not internet delivery. SQLite tests assess startup copy, credential redaction, subsequent staleness and refresh on restart; no continuous synchronization is claimed. Database timestamp adjustment tests expiry as an integration check and does not replace natural 24-hour observation. Performance criteria were recorded before load generation and remain specific to this small local environment.

Unexecuted or excluded checks:

{table(skipped)}

## 4.11.6 Testing Summary

The evidence establishes the outcomes recorded for the implemented scope and distinguishes automated API, integration, component and device evidence. Outstanding defects and blocked/manual scenarios remain visible. Reproduction uses `python3 testing/run_all.py`; the accompanying checklist states the prerequisites for optional live services and device platforms. No claim of complete application, security, external-service or cross-platform coverage is made.
'''
    (directory/'TM471B_SECTION_4_11.md').write_text(academic)
    e=lambda x:html.escape(str(x),quote=True)
    colors={'PASS':'#16734d','FAIL':'#b92f3d','SKIP':'#8a6506','BLOCKED':'#5a6276'}
    sections=[]
    for layer,items in layers.items():
        rows=[]
        for r in items:
            rows.append(f'<tr><td>{e(r["id"])}<br>{e(r["feature"])}</td><td>{e(r["objective"])}<details><summary>Input / steps</summary><pre>{e(text(r["input_data"]))}</pre></details></td><td>{e(r["expected_output"])}</td><td style="color:{colors[r["status"]]}"><b>{r["status"]}</b><br>{e(r.get("execution_timestamp"))}<br>{r["duration_seconds"]:.3f} s<br>{e(r["failure_explanation"])}<p>{e(observed(r))}</p><details><summary>Actual evidence</summary><pre>{e(json.dumps(r["actual_output"],ensure_ascii=False,indent=2))}</pre></details></td></tr>')
        sections.append(f'<h2>{e(layer)}</h2><table><thead><tr><th>ID / feature</th><th>Objective / input</th><th>Expected</th><th>Actual / status</th></tr></thead><tbody>{"".join(rows)}</tbody></table>')
    bars=''.join(f'<div class="barrow">{s}<div style="width:{stats[s]/max(stats["total"],1)*100:.2f}%;background:{colors[s]}"></div>{stats[s]}</div>' for s in STATUSES)
    page=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>TrainIQ comprehensive testing report</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{{font:14px/1.5 system-ui;color:#182537;background:#eef2f7}}main{{background:white;max-width:1400px;margin:24px auto;padding:32px}}h1{{font-size:32px}}table{{border-collapse:collapse;width:100%;table-layout:fixed}}th,td{{border:1px solid #ccd6e3;padding:10px;vertical-align:top;overflow-wrap:anywhere}}th{{background:#e9eff7}}pre{{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px}}.barrow{{display:flex;gap:12px;align-items:center;margin:8px 0}}.barrow div{{height:24px}}@media print{{body{{background:white}}main{{margin:0;padding:0}}tr{{break-inside:avoid}}thead{{display:table-header-group}}@page{{size:A4 landscape;margin:12mm}}}}</style></head><body><main><p>Arab Open University · TM471B · Chapter 4.11</p><h1>TrainIQ comprehensive testing report</h1><p>{e(data['generated_at'])}</p><pre>{e(json.dumps(stats,indent=2))}</pre>{bars}<p>Evidence layers are separate. Combined counts are not application coverage. Simulated AI/SMTP are labeled; only executed device journeys establish device behavior.</p><h2>Defects</h2><pre>{e(defect_text)}</pre>{''.join(sections)}<h2>Actual environment</h2><pre>{e(json.dumps(metadata,indent=2))}</pre></main></body></html>'''
    (directory/'TEST_RESULTS.html').write_text(page)
    return stats
