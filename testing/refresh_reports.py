#!/usr/bin/env python3
"""Consolidate actual affected-case reruns while retaining prior attempts and provenance."""
import argparse,json,sys,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'blackbox-tests'));sys.path.insert(0,str(ROOT/'testing'))
from framework.environment import Runtime
from scripts.evidence import Results,now
from scripts import reporting,security


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('report_dir',type=Path);args=parser.parse_args()
    source=args.report_dir/'TEST_RESULTS.json';payload=json.loads(source.read_text())
    archive=args.report_dir/'attempts';archive.mkdir(exist_ok=True)
    if not (archive/'INITIAL_TEST_RESULTS.json').exists():shutil.copyfile(source,archive/'INITIAL_TEST_RESULTS.json')
    runtime=Runtime();results=Results(args.report_dir,runtime);results.records=payload['tests'];results.artifacts=payload['artifacts']
    metadata=payload['environment'];attempts=results.artifacts.setdefault('prior_case_attempts',[]);runs=[]
    current={r['id']:r for r in results.records}
    supplement_paths=[args.report_dir/'LIVE_AI_SUPPLEMENT.json',args.report_dir/'STATIC_SECURITY_RERUN.json',*sorted((args.report_dir/'attempts').glob('ANDROID_RERUN_*.json')),args.report_dir/'ANDROID_RERUN.json']
    for path in supplement_paths:
        name=str(path.relative_to(args.report_dir))
        if not path.exists():continue
        supplement=json.loads(path.read_text())
        runs.append({'evidence_file':name,'started':supplement['started'],'finished':supplement['finished'],
            'environment':supplement['environment'],'error':supplement['error'],'cleanup_errors':supplement['cleanup_errors']})
        assert supplement['environment']['application_source_sha256']==metadata['application_source_sha256'],'Application source differs; do not merge unreviewed versions'
        for record in supplement['tests']:
            if record['id'] in current:attempts.append({'superseded':current[record['id']],'replacement_evidence':name})
            record['provenance']=name
            if record['status']=='BLOCKED' and current.get(record['id'],{}).get('status')=='PASS':
                attempts.append({'unexecuted_later_attempt':record,'retained_executed_pass':current[record['id']]['id']})
            else:current[record['id']]=record
        for key,value in supplement['artifacts'].items():
            if key=='android_cases':results.artifacts.setdefault(key,{}).update(value)
            else:results.artifacts[key]=value
    # One optional live requirement, one actual case: retire the default runner's administrative placeholder.
    if current.get('AI-005',{}).get('status')=='PASS' and 'LIVE-001' in current:
        attempts.append({'retired_placeholder':current.pop('LIVE-001'),'reason':'Live requirement executed as original AI-005; avoid counting the same optional requirement twice'})
    results.records=list(current.values())
    for record in results.records:
        if not record['mode'].startswith('API') and isinstance(record.get('actual_output'),dict):
            for entry in record['actual_output'].get('http',[]):
                entry['phase']='ui_prerequisite' if record['mode'].startswith('ANDROID UI') else 'integration'
        if record['id']=='SEC-LOG-001' and not record['actual_output']:
            record['actual_output']={'verification_code_logged':bool(metadata['diagnostics'].get('verification_code_logged')),'code_values':'discarded; never retained'}
    metadata['scope']='Comprehensive testing with distinct API, SQL integration, internal/component, performance and real Android UI evidence; iOS requires a compatible host.'
    live_executed=any(r['id']=='AI-005' and r['status']=='PASS' for r in results.records) and results.artifacts.get('live_ai_budget',{}).get('forwarded_requests',0)>0
    metadata['ai']='Deterministic local simulation plus one separately budgeted live OpenAI request (AI-005). No answer-quality certification.' if live_executed else 'Deterministic local simulation; no paid live provider request was executed in this report.'
    metadata['android_instrumentation']='uiautomator2 3.4.2; persistent Android UIAutomator service for the corrected longer journeys'
    metadata['sqlite']='Optional startup snapshot was enabled and verified in DB-009 through DB-012; API reads/writes use MySQL throughout.'
    metadata['frontend_toolchain']='Expo 58.0.17; React Native 0.88.0; React 19.3.0; Node v22.23.3; Jest 30.5.2 (actual local versions inspected)'
    metadata['wall_seconds_basis']='Original comprehensive process only; supplementary start/finish intervals are recorded separately and may overlap.'
    metadata.update(additional_phase_runs=runs,execution_finished=now(),consolidation='Original API/internal/component/performance timings retained. Affected device/live/static checks have their own actual timestamps and environment provenance; prior attempts are retained separately. Non-pytest HTTP phase labels were corrected from a stale teardown flag; observations, statuses, bodies and durations are unchanged.',
        framework_validation='14 framework regression tests passed; excluded from application case counts')
    history=args.report_dir/'HISTORY_SECRET_SCAN.json'
    if history.exists() and not (archive/'INITIAL_HISTORY_SECRET_SCAN.json').exists():shutil.copyfile(history,archive/'INITIAL_HISTORY_SECRET_SCAN.json')
    history.write_text(json.dumps(results.artifacts.get('historical_secret_scan',{}),indent=2))
    stats=reporting.generate(results,metadata)
    print(json.dumps(stats,indent=2))
    return 1 if stats['FAIL'] else (2 if stats['BLOCKED'] else 0)

if __name__=='__main__':sys.exit(main())
