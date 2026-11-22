#!/usr/bin/env python3
"""Rotate only local Compose MySQL root accounts, preserving the existing data volume.
Credentials are read privately, passed through environment/stdin, and never reported.
"""
import argparse,json,os,re,secrets,subprocess,tempfile,time
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[2]


def execute(args,*,env=None,input=None,check=True,timeout=60):
    result=subprocess.run(args,env=env,input=input,capture_output=True,text=True,timeout=timeout)
    if check and result.returncode:
        raise RuntimeError(f'{args[0]} operation failed (exit {result.returncode}); command output withheld because it may contain credentials')
    return result


def configuration(path):
    data={}
    for line in path.read_text().splitlines():
        if '=' in line and not line.lstrip().startswith('#'):
            key,value=line.split('=',1);data[key.strip()]=value.strip().strip('\"\x27')
    return data


def rotate(*,apply=False,report=None):
    path=ROOT/'backend/.env';original=path.read_text();values=configuration(path)
    if not values.get('MYSQL_ROOT_PASSWORD'):raise RuntimeError('Root credential is not configured')
    if execute(['git','ls-files','--error-unmatch','backend/.env'],check=False).returncode==0:
        raise RuntimeError('backend/.env is tracked; refusing to write a credential to Git')
    container=json.loads(execute(['docker','inspect','fitness_mysql']).stdout)[0]
    project=container['Config']['Labels'].get('com.docker.compose.project')
    if not project or container['Config']['Labels'].get('com.docker.compose.service')!='mysql':
        raise RuntimeError('Target is not the expected existing Compose MySQL service')
    mounts=[m for m in container['Mounts'] if m['Destination']=='/var/lib/mysql']
    if len(mounts)!=1 or mounts[0]['Type']!='volume':raise RuntimeError('Expected one persistent named MySQL data volume')
    volume=mounts[0]['Name']
    compose=['docker','compose','--project-name',project,'--file',str(ROOT/'backend/docker-compose.yml'),'--env-file',str(path)]
    settings={k:v for k,v in os.environ.items() if k not in values}
    model=json.loads(execute(compose+['config','--format','json'],env=settings).stdout)
    declared=model['volumes']['mysql_data'].get('name',project+'_mysql_data')
    if declared!=volume:raise RuntimeError('Compose volume differs from the running database; refusing recreation')
    old=values['MYSQL_ROOT_PASSWORD']
    if not re.fullmatch(r'[A-Za-z0-9_.!@%+=:/~-]+',old):raise RuntimeError('Existing root credential requires a different safe SQL quoting path')
    def sql(password,statement,check=True,host=None):
        command=['docker','exec','--interactive','--env','MYSQL_PWD','fitness_mysql','mysql','--user=root','--batch','--skip-column-names']
        if host:command+=['--protocol=TCP','--host='+host]
        return execute(command,
            env={**os.environ,'MYSQL_PWD':password},input=statement,check=check,timeout=20)
    hosts=sql(old,"SELECT Host FROM mysql.user WHERE User='root' ORDER BY Host;\n").stdout.splitlines()
    if not hosts or any(not re.fullmatch(r'[A-Za-z0-9_.:%-]+',host) for host in hosts):raise RuntimeError('Unexpected root account host definitions')
    app_command=['docker','exec','--env','MYSQL_PWD','fitness_mysql','mysql','--user='+values['MYSQL_USER'],'--database='+values['MYSQL_DATABASE'],'--batch','--skip-column-names','--execute','SELECT 1']
    if execute(app_command,env={**os.environ,'MYSQL_PWD':values['MYSQL_PASSWORD']},check=False,timeout=20).returncode:
        raise RuntimeError('Application database account is not healthy before rotation')
    result={'action':'local_mysql_root_rotation','planned_at':datetime.now(ZoneInfo('Asia/Bahrain')).isoformat(timespec='seconds'),
        'container':'fitness_mysql','compose_project':project,'data_volume':volume,'root_hosts':hosts,
        'app_account_healthy_before':True,'root_authentication_before':True,'executed':False}
    if not apply:return result
    new=secrets.token_urlsafe(48)
    text,count=re.subn(r'(?m)^MYSQL_ROOT_PASSWORD=.*$',lambda match:'MYSQL_ROOT_PASSWORD='+new,original)
    if count!=1:raise RuntimeError('Expected exactly one root credential assignment')
    work=ROOT/'testing/.runtime';work.mkdir(exist_ok=True,parents=True)
    private=Path(tempfile.mkdtemp(prefix='root-rotation-',dir=work));private.chmod(0o700)
    staged=private/'.env'
    with os.fdopen(os.open(staged,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as handle:handle.write(text)
    attempted=False;env_written=False;retain_recovery=False
    def password_sql(value):
        # localhost is altered last, keeping a usable admin connection during the operation.
        ordered=sorted(hosts,key=lambda host:host=='localhost')
        return ''.join("ALTER USER 'root'@'"+host+"' IDENTIFIED BY '"+value.replace("'","''")+"';\n" for host in ordered)
    try:
        attempted=True
        sql(old,password_sql(new))
        if sql(new,'SELECT 1;\n',check=False).returncode:raise RuntimeError('New root authentication did not validate')
        os.replace(staged,path);env_written=True
        execute(compose+['up','--detach','--no-deps','--force-recreate','mysql'],env=settings,timeout=180)
        deadline=time.monotonic()+120
        while time.monotonic()<deadline:
            if sql(new,'SELECT 1;\n',check=False).returncode==0:break
            time.sleep(2)
        else:raise RuntimeError('Database did not become ready with the rotated credential')
        active=json.loads(execute(['docker','inspect','fitness_mysql']).stdout)[0]
        actual=[m['Name'] for m in active['Mounts'] if m['Destination']=='/var/lib/mysql']
        if actual!=[volume]:raise RuntimeError('Persistent data volume identity changed unexpectedly')
        configured=dict(item.split('=',1) for item in active['Config']['Env'] if '=' in item)
        if configured.get('MYSQL_ROOT_PASSWORD')!=new:raise RuntimeError('Container environment was not refreshed')
        old_rejected=sql(old,'SELECT 1;\n',check=False).returncode!=0
        if not old_rejected:raise RuntimeError('Exposed old credential still authenticates')
        address=next(n['IPAddress'] for n in active['NetworkSettings']['Networks'].values() if n.get('IPAddress'))
        remote_new=sql(new,'SELECT CURRENT_USER();\n',host=address)
        remote_old_rejected=sql(old,'SELECT 1;\n',check=False,host=address).returncode!=0
        if not remote_old_rejected:raise RuntimeError('Exposed old credential still authenticates over TCP')
        after=execute(app_command,env={**os.environ,'MYSQL_PWD':values['MYSQL_PASSWORD']},check=False,timeout=20)
        if after.returncode:raise RuntimeError('Application account health check failed after rotation')
        result.update(executed=True,status='PASS',new_root_authentication=True,exposed_old_root_authentication_rejected=True,
            environment_updated=True,container_environment_refreshed=True,persistent_volume_unchanged=True,
            application_credentials_unchanged=True,app_account_healthy_after=True,exposed_old_root_tcp_authentication_rejected=remote_old_rejected,new_root_tcp_authentication=True,configuration_mode='0600',
            completed_at=datetime.now(ZoneInfo('Asia/Bahrain')).isoformat(timespec='seconds'))
    except Exception:
        # Preserve an administrator recovery configuration privately if rollback cannot be completed.
        try:
            if attempted:
                admin=next((candidate for candidate in (new,old) if sql(candidate,'SELECT 1;\n',check=False).returncode==0),None)
                if admin is None:raise RuntimeError('No working administrator connection')
                sql(admin,password_sql(old))
            if env_written:
                with os.fdopen(os.open(staged,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600),'w') as handle:handle.write(original)
                os.replace(staged,path)
                execute(compose+['up','--detach','--no-deps','--force-recreate','mysql'],env=settings,timeout=180)
        except Exception:
            retain_recovery=True
            recovery=private/'root-recovery.json'
            with os.fdopen(os.open(recovery,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as handle:json.dump({'previous':old,'replacement':new},handle)
            raise RuntimeError('Rotation failed; private administrator recovery material retained at '+str(recovery)+'; values withheld') from None
        raise
    finally:
        # No persistent plaintext backup or replacement list is retained.
        if not retain_recovery:
            if staged.exists():staged.unlink()
            private.rmdir()
    if report:
        report.parent.mkdir(parents=True,exist_ok=True)
        with os.fdopen(os.open(report,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600),'w') as handle:json.dump(result,handle,indent=2)
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--execute',action='store_true');parser.add_argument('--report',type=Path)
    args=parser.parse_args()
    print(json.dumps(rotate(apply=args.execute,report=args.report),indent=2))
