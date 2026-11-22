import json,os,subprocess,time,xml.etree.ElementTree as ET
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
from .evidence import now

ROOT=Path(__file__).resolve().parents[2]

def execute(args,cwd,timeout=600,env=None):
    start=time.monotonic()
    result=subprocess.run(args,cwd=cwd,env=env,capture_output=True,text=True,timeout=timeout)
    return result,time.monotonic()-start

def run(results,directory):
    frontend=ROOT/'frontend'
    unit=directory/'node-unit.xml';native=directory/'native.json';coverage=directory/'coverage'
    stamp=now()
    files=sorted(str(p.relative_to(frontend)) for p in (frontend/'tests').glob('*.test.cjs'))
    process,duration=execute(['node','--test','--test-reporter=junit','--test-reporter-destination='+str(unit),*files],frontend)
    if unit.exists():
        tree=ET.parse(unit)
        count=0
        for count,item in enumerate(tree.iter('testcase'),1):
            failure=item.find('failure');skipped=item.find('skipped')
            status='FAIL' if failure is not None else ('SKIP' if skipped is not None else 'PASS')
            name=item.get('name','unnamed')
            results.add(f'UNIT-{count:03}','Frontend contract/unit',name,{'source':item.get('classname'),'framework':'node:test'},
                'Existing behavioral assertions pass',{'junit_testcase':item.attrib},status,float(item.get('time',0)),stamp,
                'NODE CONTRACT / CONTROLLED NETWORK',failure.text if failure is not None else '')
        if not count:raise RuntimeError('Node reporter emitted no test cases')
    else:
        results.add('UNIT-INFRA','Frontend contract/unit','Execute Node tests',{},'JUnit evidence emitted',{},'BLOCKED',duration,stamp,reason='Node JUnit missing: '+process.stderr[-500:])
    print('Frontend contract tests collected',flush=True)
    stamp=now()
    process,duration=execute(['node','node_modules/jest/bin/jest.js','--runInBand','--json','--outputFile='+str(native),
        '--coverage','--coverageDirectory='+str(coverage),'--coverageReporters=json-summary'],frontend)
    if native.exists():
        payload=json.loads(native.read_text());index=0
        for file in payload['testResults']:
            for item in file['assertionResults']:
                index+=1
                status={'passed':'PASS','failed':'FAIL','pending':'SKIP','todo':'SKIP','disabled':'SKIP'}.get(item['status'],'BLOCKED')
                results.add(f'NATIVE-{index:03}','Mobile component/navigation',item['fullName'],{'source':str(Path(file['name']).relative_to(ROOT))},
                    'Existing component/navigation assertions pass',{'jest_status':item['status'],'timestamp_basis':'suite start; individual start time not exposed'},status,
                    (item.get('duration') or 0)/1000,stamp,'REACT NATIVE COMPONENT / CONTROLLED NETWORK','; '.join(item.get('failureMessages',[])))
        if index==0:raise RuntimeError('Jest emitted no assertions')
        summary=coverage/'coverage-summary.json'
        if summary.exists():results.artifacts['component_coverage']=json.loads(summary.read_text())
        results.artifacts['native_runner']={'exit_code':process.returncode,'wall_seconds':duration,'success':payload.get('success')}
    else:
        results.add('NATIVE-INFRA','Mobile component/navigation','Run React Native tests',{},'Jest JSON evidence emitted',{},'BLOCKED',duration,stamp,reason='Jest reporter missing: '+process.stderr[-500:])
    print('React Native component tests collected',flush=True)
    stamp=now()
    settings=os.environ.copy();settings['KITO_LIVE_EVAL']='0'
    for key in list(settings):
        if key.startswith('OPENAI_'):settings.pop(key)
    process,duration=execute(['go','test','-json','./...'],ROOT/'backend',env=settings)
    events={}
    for line in process.stdout.splitlines():
        try:event=json.loads(line)
        except ValueError:continue
        name=event.get('Test')
        if name and '/' not in name:
            key=(event['Package'],name)
            if event.get('Action') in {'pass','fail','skip'}:events[key]=event
    for i,((package,name),event) in enumerate(events.items(),1):
        results.add(f'GO-{i:03}','Backend internal unit',name,{'package':package},'Existing internal Go assertions pass',
            {'action':event['Action']},event['Action'],event.get('Elapsed',0),event.get('Time',stamp),'GO INTERNAL (NOT BLACK-BOX)',
            'Opt-in paid live evaluation not selected' if event['Action']=='skip' else '')
    results.artifacts['go_runner']={'exit_code':process.returncode,'wall_seconds':duration,'top_level_tests':len(events)}
    if process.returncode and not any(e['Action']=='fail' for e in events.values()):
        results.add('GO-BUILD','Backend internal unit','Compile Go test packages',{},'go test exit 0',{},'FAIL',duration,stamp,reason=process.stderr[-1500:])
    stamp=now()
    process,duration=execute(['node','node_modules/typescript/bin/tsc','--noEmit'],frontend)
    results.add('BUILD-TS','Build validation','TypeScript type validation',{'command':'npx tsc --noEmit'},'Exit 0 without type errors',
        {'exit_code':process.returncode,'diagnostics':(process.stdout+process.stderr)[-2500:]},'PASS' if process.returncode==0 else 'FAIL',duration,stamp,'STATIC TYPE CHECK')
