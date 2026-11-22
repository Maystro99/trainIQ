#!/usr/bin/env python3
"""One-command comprehensive TrainIQ testing, reusing the existing black-box suite."""
import argparse,importlib.metadata,json,os,platform,signal,subprocess,sys,tempfile,time,venv
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT=Path(__file__).resolve().parents[1]
BLACKBOX=ROOT/'blackbox-tests'
sys.path.insert(0,str(BLACKBOX));sys.path.insert(0,str(ROOT/'testing'))

def bootstrap():
    python=BLACKBOX/'.venv/bin/python'
    if Path(sys.executable)!=python:
        if not python.exists():venv.create(BLACKBOX/'.venv',with_pip=True)
        probe=subprocess.run([str(python),'-c','import pytest,requests,aiosmtpd,uiautomator2'],capture_output=True)
        if probe.returncode:subprocess.run([str(python),'-m','pip','install','-r',str(ROOT/'testing/requirements.txt')],check=True)
        os.execv(str(python),[str(python),str(Path(__file__).resolve()),*sys.argv[1:]])

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--skip-ui',action='store_true',help='Explicitly exclude emulator journeys; reported as SKIP')
    parser.add_argument('--skip-slow',action='store_true',help='Explicitly skip real verification expiry/resend waits')
    parser.add_argument('--api-select',default='',help='Development-only pytest selection; report discloses incomplete API scope')
    parser.add_argument('--live-ai',action='store_true',help='Explicit paid-service opt-in; one request maximum, guarded by supplied budget/prices')
    parser.add_argument('--live-budget-usd',type=float,default=0)
    parser.add_argument('--input-usd-per-million',type=float,default=0,help='Current independently verified model input price')
    parser.add_argument('--output-usd-per-million',type=float,default=0,help='Current independently verified model output price')
    parser.add_argument('--live-price-source',default='',help='Official price source and verification date, recorded for audit')
    args=parser.parse_args()
    import pytest
    from framework.environment import Runtime
    from framework.plugin import ResultPlugin
    from scripts.environment import Environment
    from scripts.evidence import Results,now
    from scripts import integration,performance,security,tool_suites,reporting
    from mobile.journeys import run as mobile_run,SCENARIOS
    from scripts.live import BudgetRelay
    stamp=datetime.now(ZoneInfo('Asia/Bahrain')).strftime('%Y-%m-%d_%H-%M-%S')
    directory=ROOT/'testing/reports'/stamp;directory.mkdir(parents=True,exist_ok=False);directory.chmod(0o700)
    runtime=Runtime(skip_slow=args.skip_slow);env=Environment(runtime);results=Results(directory,runtime)
    signal.signal(signal.SIGTERM,lambda signum,frame:(_ for _ in ()).throw(KeyboardInterrupt()))
    started=time.monotonic();metadata={'execution_started':now(),'python':platform.python_version(),'platform':platform.platform(),
        'cpu_logical_count':os.cpu_count(),'ram_total_kib':next((line.split(':',1)[1].strip() for line in Path('/proc/meminfo').read_text().splitlines() if line.startswith('MemTotal:')),None),
        'api_selection':args.api_select or 'all cases','historical_reports':'Preserved; no old test outcome is imported','performance_criteria':'testing/reports/PERFORMANCE_ACCEPTANCE_CRITERIA.md'}
    plugin=ResultPlugin(runtime);temporary=tempfile.TemporaryDirectory(prefix='trainiq-tools-');runner_errors=[];api_exit=None
    try:
        print('Starting owned disposable MySQL/backend/SMTP/AI services…',flush=True)
        try:env.start()
        except Exception as exc:
            runtime.environment_error=runtime.redactor.text(str(exc));runner_errors.append(runtime.environment_error)
        options=[str(BLACKBOX/'tests'),'-c',str(BLACKBOX/'pytest.ini'),'-q','--tb=no','--show-capture=no']
        if args.api_select:options+=['-k',args.api_select]
        api_exit=int(pytest.main(options,plugins=[plugin]));results.import_api(list(plugin.records.values()))
        if not runtime.environment_error:
            print('Database/reliability/security integration phase…',flush=True)
            try:integration.run(env,results)
            except (Exception,pytest.skip.Exception) as exc:
                results.add('INTEGRATION-INFRA','Database','Provision integration prerequisites',{},'Synthetic API fixtures available',{},'BLOCKED',reason=runtime.redactor.text(str(exc)))
            security.run(results)
            print('Controlled local performance phase…',flush=True)
            try:performance.run(env,results)
            except (Exception,pytest.skip.Exception) as exc:
                results.add('PERF-INFRA','Performance','Establish performance fixtures',{},'Owned accounts and sessions available',{},'BLOCKED',reason=runtime.redactor.text(str(exc)))
        else:
            for ident,feature in [('DB-INFRA','Database'),('PERF-INFRA','Performance')]:
                results.add(ident,feature,'Start isolated service prerequisites',{},'Local services ready',{},'BLOCKED',reason=runtime.environment_error)
        print('Existing Node, React Native, Go and TypeScript suites…',flush=True)
        try:tool_suites.run(results,Path(temporary.name))
        except Exception as exc:
            results.add('TOOLS-INFRA','Tool suites','Execute existing repository test frameworks',{},'Tool suite evidence available',{},'BLOCKED',reason=runtime.redactor.text(str(exc)))
        if runtime.environment_error or args.skip_ui:
            for ident,(objective,steps) in SCENARIOS.items():
                results.add(ident,'Android UI',objective,steps,'Actual UI scenario completes',{},'SKIP' if args.skip_ui else 'BLOCKED',mode='ANDROID UI',reason='Explicit --skip-ui' if args.skip_ui else runtime.environment_error)
        else:
            print('Actual Android UI phase (fresh temporary AVD)…',flush=True)
            mobile_run(env,results)
        results.add('IOS-001','iOS UI','Simulator/device journeys',{'platform':'Linux'},'Compatible macOS/Xcode simulator or iOS physical-device evidence',{},'BLOCKED',mode='IOS UI',reason='Linux host has no compatible iOS simulator. Follow MANUAL_TEST_CHECKLIST.md on macOS.')
        if args.live_ai:
            if not all((args.live_budget_usd>0,args.input_usd_per_million>0,args.output_usd_per_million>0,args.live_price_source,os.environ.get('TRAINIQ_BLACKBOX_OPENAI_KEY'))):
                results.add('LIVE-001','Live AI','One bounded live fitness request',{},'Explicit opt-in, environment key, verified prices/source and positive budget',{},'BLOCKED',mode='LIVE AI',reason='Missing live key/budget/verified-price configuration; no paid request sent')
            elif not runtime.environment_error:
                from framework.client import Factory
                relay=BudgetRelay(os.environ['TRAINIQ_BLACKBOX_OPENAI_KEY'],args.live_budget_usd,args.input_usd_per_million,args.output_usd_per_million)
                runtime.redactor.register(os.environ['TRAINIQ_BLACKBOX_OPENAI_KEY']);relay.start()
                original=dict(env.backend_environment)
                try:
                    env.backend_environment.update(OPENAI_API_KEY='local-relay-credential',OPENAI_BASE_URL=relay.url)
                    env.restart()
                    def live():
                        a=Factory(runtime).verified(profile=True)
                        response=a.api.call('POST','/api/chat',{'message':'Suggest one general warm-up habit.'})
                        results.artifacts['live_ai_budget']={'forwarded_requests':relay.requests,'configured_max_usd':args.live_budget_usd,'conservative_upper_cost_usd':relay.estimated_max_cost,'price_source':args.live_price_source,'usage':relay.usage}
                        assert response.status_code==200 and response.json()['Chatbot'].strip()
                        return {'status':200,'reply_nonempty':True,'quality_not_assessed':True,'requests':relay.requests}
                    results.check('LIVE-001','Live AI','One bounded live fitness request',{'synthetic_question':True,'max_requests':1},'200 nonempty reply; budget guard respected',live,mode='LIVE AI')
                finally:
                    env.backend_environment=original;relay.close()
        else:
            results.add('LIVE-001','Live AI','Optional paid live provider check',{'max_requests':1},'Explicit opt-in plus configured key/budget/prices',{},'SKIP',mode='LIVE AI',reason='Not selected; deterministic provider checks ran locally. See README for budget-guarded live mode.')
    except KeyboardInterrupt:
        runner_errors.append('Run interrupted; incomplete phases are not claimed executed')
    except Exception as exc:
        runner_errors.append(runtime.redactor.text(type(exc).__name__+': '+str(exc)))
    finally:
        try:cleanup=env.close()
        except Exception as exc:cleanup=[runtime.redactor.text(str(exc))]
        temporary.cleanup()
        metadata.update(runtime.metadata,diagnostics=runtime.diagnostics,runner_errors=runner_errors,cleanup_errors=cleanup,
            pytest_exit_code=api_exit,collection_errors=plugin.errors,wall_seconds=time.monotonic()-started,
            testing_libraries={name:importlib.metadata.version(name) for name in ('pytest','requests','aiosmtpd','uiautomator2')},
            mobile_framework='uiautomator2 persistent Android UIAutomator + adb; actual hierarchy assertions, not mocked UI',live_selected=args.live_ai,
            scope='Comprehensive testing; actual results distinguish API, direct SQL integration, controlled component/internal tests, performance and device UI phases.')
        # Ensure runner/provisioning failure cannot turn an incomplete phase into a silent success.
        if runner_errors or plugin.errors:
            results.add('RUNNER-001','Infrastructure','Complete all requested testing phases',{},'No runner or collection errors',{'errors':runner_errors,'collection_errors':plugin.errors},'BLOCKED',reason='Required phase interrupted or unavailable')
        stats=reporting.generate(results,metadata)
        print(json.dumps({'report_directory':str(directory),**stats},indent=2),flush=True)
        # BLOCKED device/platform cases remain nonzero even when every executable test passes.
        code=1 if stats['FAIL'] else (2 if stats['BLOCKED'] or runner_errors or cleanup or not stats['executed'] or api_exit not in (0,None) else 0)
        print('Runner exit code: '+str(code),flush=True)
    return code

if __name__=='__main__':
    try:bootstrap()
    except (OSError,subprocess.SubprocessError) as exc:
        from types import SimpleNamespace
        from framework.privacy import Redactor
        from scripts.evidence import Results
        from scripts.reporting import generate
        directory=ROOT/'testing/reports'/datetime.now(ZoneInfo('Asia/Bahrain')).strftime('%Y-%m-%d_%H-%M-%S')
        directory.mkdir(parents=True,exist_ok=True)
        runtime=SimpleNamespace(redactor=Redactor())
        results=Results(directory,runtime)
        results.add('INFRA-BOOTSTRAP','Infrastructure','Install test dependencies',{},'Required test packages available',{},'BLOCKED',reason='Dependency bootstrap failed: '+type(exc).__name__)
        generate(results,{'environment_error':'Testing dependencies unavailable; no application checks executed'})
        print('BLOCKED: testing prerequisites unavailable; reports: '+str(directory),file=sys.stderr)
        sys.exit(2)
    sys.exit(main())
