#!/usr/bin/env python3
"""Optional real 24-hour session test. Never substitutes a database timestamp change."""
import argparse,sys,time,signal,json
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'blackbox-tests'));sys.path.insert(0,str(ROOT/'testing'))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    from framework.environment import Runtime
    from framework.client import Factory
    from scripts.environment import Environment
    from scripts.evidence import Results
    from scripts.reporting import generate
    runtime=Runtime();env=Environment(runtime)
    directory=ROOT/'testing/reports'/datetime.now(ZoneInfo('Asia/Bahrain')).strftime('%Y-%m-%d_%H-%M-%S')
    directory.mkdir(parents=True);directory.chmod(0o700);results=Results(directory,runtime)
    signal.signal(signal.SIGTERM,lambda signum,frame:(_ for _ in ()).throw(KeyboardInterrupt()))
    try:
        env.start()
        def natural():
            account=Factory(runtime).verified()
            cookie=account.api.session.cookies.get('session')
            assert account.api.call('QUERY','/api/logs/weight').status_code==200
            started=time.monotonic();deadline=started+86402
            print('Waiting 86402 real seconds in the owned environment. Ctrl-C cleans up.',flush=True)
            while time.monotonic()<deadline:
                if env.process.poll() is not None:raise RuntimeError('Backend exited during 24-hour observation')
                time.sleep(min(30,max(0,deadline-time.monotonic())))
            # Explicit replay bypasses client-side cookie expiry so the server must reject it.
            account.api.session.cookies.clear();account.api.session.cookies.set('session',cookie)
            response=account.api.call('QUERY','/api/logs/weight')
            assert response.status_code==401
            return {'elapsed_seconds':time.monotonic()-started,'replayed_cookie_status':401,'server_side_expiry_checked':True}
        results.check('AUTH-013','Authentication','Natural server-side session lifetime','Wait 86402 seconds; explicitly replay original cookie','200 before expiry; 401 after real 24 hours',natural,mode='LONG-RUNNING REAL HTTP')
    except KeyboardInterrupt:
        results.add('AUTH-013','Authentication','Natural session lifetime',{'wait_seconds':86402},'Complete real 24-hour observation',{},'BLOCKED',reason='Interrupted before required observation completed')
    except Exception as exc:
        results.add('AUTH-013','Authentication','Natural session lifetime',{},'Owned environment remains available',{},'BLOCKED',reason=runtime.redactor.text(str(exc)))
    finally:
        errors=env.close()
        stats=generate(results,{**runtime.metadata,'cleanup_errors':errors,'scope':'One natural-lifetime case only; not a complete application rerun'})
        print(json.dumps({'reports':str(directory),**stats},indent=2))
    return 1 if stats['FAIL'] else (2 if stats['BLOCKED'] or errors else 0)

if __name__=='__main__':sys.exit(main())
