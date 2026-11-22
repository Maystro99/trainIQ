#!/usr/bin/env python3
"""Rerun selected layers without repeating unchanged API/component tests; preserve attempts."""
import argparse,os,sys,json,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'blackbox-tests'));sys.path.insert(0,str(ROOT/'testing'))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report-dir',type=Path,required=True)
    parser.add_argument('--android',action='store_true')
    parser.add_argument('--android-select',default='',help='Comma-separated failed UI case IDs to rerun')
    parser.add_argument('--live-ai',action='store_true')
    parser.add_argument('--use-repository-provider-key',action='store_true',help='Explicitly read only provider key from backend/.env; never print or persist it')
    parser.add_argument('--live-budget-usd',type=float,default=0)
    parser.add_argument('--input-usd-per-million',type=float,default=0)
    parser.add_argument('--output-usd-per-million',type=float,default=0)
    parser.add_argument('--live-price-source',default='')
    args=parser.parse_args()
    import pytest
    from framework.environment import Runtime
    from framework.plugin import ResultPlugin
    from scripts.environment import Environment
    from scripts.evidence import Results,now
    from scripts.live import BudgetRelay
    from mobile.journeys import run as android
    runtime=Runtime();env=Environment(runtime);results=Results(args.report_dir,runtime)
    args.report_dir.mkdir(parents=True,exist_ok=True)
    started=now();error=None;relay=None;prior_env=None
    try:
        env.start()
        if args.android:android(env,results,set(args.android_select.split(',')) if args.android_select else None)
        if args.live_ai:
            if args.use_repository_provider_key:
                values={}
                for line in (ROOT/'backend/.env').read_text().splitlines():
                    if '=' in line and not line.lstrip().startswith('#'):
                        key,value=line.split('=',1);values[key.strip()]=value.strip().strip('\"\x27')
                key=values.get('OPENAI_API') or values.get('OPENAI_API_KEY','')
            else:key=os.environ.get('TRAINIQ_BLACKBOX_OPENAI_KEY','')
            if not key or not args.live_price_source:raise RuntimeError('Explicit live credential and verified price source required')
            runtime.redactor.register(key)
            relay=BudgetRelay(key,args.live_budget_usd,args.input_usd_per_million,args.output_usd_per_million);relay.start()
            env.backend_environment.update(OPENAI_API_KEY='local-relay-credential',OPENAI_API='',OPENAI_BASE_URL=relay.url)
            env.restart();runtime.ai_mode='live'
            plugin=ResultPlugin(runtime)
            result=pytest.main([str(ROOT/'blackbox-tests/tests/test_ai.py'),'-c',str(ROOT/'blackbox-tests/pytest.ini'),'-k','AI-005','-q','--tb=no'],plugins=[plugin])
            results.import_api(list(plugin.records.values()))
            results.artifacts['live_ai_budget']={'forwarded_requests':relay.requests,'configured_max_usd':args.live_budget_usd,
                'conservative_upper_cost_usd':relay.estimated_max_cost,'price_source':args.live_price_source,'usage':relay.usage,
                'input_price_per_million':args.input_usd_per_million,'output_price_per_million':args.output_usd_per_million}
    except (Exception,pytest.skip.Exception) as exc:
        error=runtime.redactor.text(str(exc))
        print('Supplement error: '+error,flush=True)
    finally:
        if relay:relay.close()
        cleanup=env.close()
        payload=runtime.redactor.clean({'started':started,'finished':now(),'tests':results.records,'artifacts':results.artifacts,
            'environment':runtime.metadata,'error':error,'cleanup_errors':cleanup})
        name='LIVE_AI_SUPPLEMENT.json' if args.live_ai else 'ANDROID_RERUN.json'
        prior=args.report_dir/name
        if prior.exists():
            import shutil
            archive=args.report_dir/'attempts';archive.mkdir(exist_ok=True)
            shutil.copyfile(prior,archive/(name.replace('.json','')+'_'+str(time.time_ns())+'.json'))
        (args.report_dir/name).write_text(json.dumps(payload,indent=2,ensure_ascii=False))
        print(json.dumps({'supplement':str(args.report_dir/name),'statuses':[(r['id'],r['status']) for r in results.records],'error':error},indent=2),flush=True)
    return 1 if error or any(r['status']=='FAIL' for r in results.records) else (2 if cleanup or not results.records or any(r['status']=='BLOCKED' for r in results.records) else 0)

if __name__=='__main__':sys.exit(main())
