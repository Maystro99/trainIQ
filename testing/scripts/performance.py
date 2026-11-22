import math,os,time,statistics
from concurrent.futures import ThreadPoolExecutor
import requests
from framework.client import Factory

def run(env,results):
    factory=Factory(env.runtime)
    accounts=[factory.verified(profile=True) for _ in range(4)]
    output=[]
    for stage,(users,repeats) in enumerate(((1,20),(4,15)),1):
        def measured():
            samples=[]
            def client(account):
                local=[]
                with requests.Session() as session:
                    session.trust_env=False;session.headers.update(account.api.session.headers);session.cookies.update(account.api.session.cookies)
                    # One warm-up per client is not part of latency statistics.
                    warmup=session.request('QUERY',env.runtime.base_url+'/api/profile',json={},timeout=10)
                    assert warmup.status_code==200
                    for _ in range(repeats):
                        start=time.perf_counter()
                        try:
                            response=session.request('QUERY',env.runtime.base_url+'/api/profile',json={},timeout=10)
                            status=response.status_code;error=None
                        except requests.RequestException as exc:
                            status=None;error=type(exc).__name__
                        local.append(dict(latency_ms=(time.perf_counter()-start)*1000,status=status,transport_error=error))
                        time.sleep(.3)
                return local
            started=time.perf_counter()
            with ThreadPoolExecutor(max_workers=users) as pool:
                for local in pool.map(client,accounts[:users]):samples.extend(local)
            elapsed=time.perf_counter()-started
            values=sorted(s['latency_ms'] for s in samples)
            errors=sum(s['status']!=200 for s in samples)
            detail=dict(users=users,requests=len(samples),wall_seconds=elapsed,warmups_excluded=users,
                average_ms=statistics.mean(values),median_ms=statistics.median(values),p95_ms=values[math.ceil(.95*len(values))-1],
                min_ms=min(values),max_ms=max(values),errors=errors,error_rate_percent=100*errors/len(samples),
                requests_per_second=len(samples)/elapsed,status_counts={str(status):sum(s['status']==status for s in samples) for status in {s['status'] for s in samples}},raw_samples=samples)
            output.append(detail)
            results.artifacts['performance']=output
            assert errors==0, f'{errors} non-200/transport errors under {users} users'
            assert detail['p95_ms']<=1000, f'p95 {detail["p95_ms"]:.3f} ms exceeds predeclared 1000 ms criterion'
            assert env.process.poll() is None
            return detail
        results.check(f'PERF-{stage:03}','Performance',f'Controlled {users}-user profile read stage',
            {'users':users,'requests_per_user':repeats,'think_time_ms':300,'method':'QUERY','path':'/api/profile'},
            '0 errors; nearest-rank p95 <=1000 ms; backend remains alive',measured,mode='CONTROLLED LOCAL PERFORMANCE')
        if output and output[-1]['errors']:
            break
