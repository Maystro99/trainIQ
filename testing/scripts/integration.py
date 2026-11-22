import os,time,hashlib,statistics,threading,json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import requests
from framework.client import Factory,API
from framework.cases import PROFILE

TABLES={'users','user_profiles','plans','workout_plans','workout_days','exercises','workout_day_exercises','weight_logs','workout_logs','exercise_logs','chat_messages','sessions','sync_queue'}

def run(env,results):
    runtime=env.runtime;factory=Factory(runtime)
    # Synthetic accounts are provisioned via public interfaces; SQL is labeled integration evidence.
    a=factory.verified(profile=True)
    b=factory.verified(profile=True)
    uid=int(a.user_id)
    def schema():
        names=set(env.sql('SHOW TABLES').splitlines())
        assert names==TABLES, f'Expected 13 tables, observed {sorted(names)}'
        return {'tables':sorted(names),'count':len(names)}
    results.check('DB-001','Database','Expected MySQL schema exists','SHOW TABLES','13 implemented tables',schema)
    def foreign_keys():
        rows=env.sql("SELECT TABLE_NAME,COLUMN_NAME,REFERENCED_TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME,COLUMN_NAME").splitlines()
        edges={tuple(row.split('\t')) for row in rows}
        needed={('exercise_logs','exercise_id','exercises'),('workout_days','user_id','users'),('workout_logs','workout_day_id','workout_days'),('user_profiles','user_id','users'),('sessions','user_id','users')}
        assert needed<=edges
        return {'foreign_key_edges':[list(e) for e in sorted(edges)]}
    results.check('DB-002','Database','Foreign-key relationships include migrated constraints','information_schema.KEY_COLUMN_USAGE','All declared parent references, including two migration FKs',foreign_keys)
    def indexes():
        rows=env.sql("SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE() AND INDEX_NAME IN ('uq_users_username','uq_session_user','uq_session_token','idx_chat_quota','idx_exercise_set') ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX").splitlines()
        assert len(rows)>=5
        for name in ('uq_users_username','uq_session_user','uq_session_token'):
            assert any(name+'\t0' in row for row in rows)
        return rows
    results.check('DB-003','Database','Uniqueness and query indexes installed','Inspect migrated indexes','Unique username/session user/session token; set/quota indexes exist',indexes)
    def orphan():
        result=env.sql("INSERT INTO weight_logs(user_id,weight_kg,log_date,note) VALUES(9223372036854775806,80,CURRENT_DATE,'synthetic orphan')",True)
        assert result.returncode!=0 and '1452' in result.stderr
        return {'mysql_error_number':1452,'insert_rejected':True}
    results.check('DB-004','Database','Foreign key prevents orphan weight record','Insert nonexistent user reference in disposable DB','MySQL 1452; no orphan inserted',orphan)
    def duplicate():
        result=env.sql(f"INSERT INTO user_profiles(user_id,goal) VALUES({uid},'weight_loss')",True)
        assert result.returncode!=0 and '1062' in result.stderr
        return {'mysql_error_number':1062,'duplicate_profile_rejected':True}
    results.check('DB-005','Database','Unique profile per user enforced','Duplicate synthetic user profile insert','MySQL 1062',duplicate)
    def rollback():
        before=int(env.sql(f'SELECT COUNT(*) FROM weight_logs WHERE user_id={uid}'))
        statement=f"START TRANSACTION; INSERT INTO weight_logs(user_id,weight_kg,log_date,note) VALUES({uid},80,CURRENT_DATE,'rollback sentinel'); INSERT INTO weight_logs(user_id,weight_kg,log_date,note) VALUES(9223372036854775806,80,CURRENT_DATE,'rollback invalid'); COMMIT"
        r=env.sql(statement,True)
        after=int(env.sql(f'SELECT COUNT(*) FROM weight_logs WHERE user_id={uid}'))
        assert r.returncode!=0 and before==after
        return {'before_count':before,'after_count':after,'connection_close_rolled_back_uncommitted_transaction':True}
    results.check('DB-006','Database','Failed multi-statement transaction leaves no partial insert','Valid insert followed by invalid FK before COMMIT','Counts unchanged after failed transaction connection closes',rollback)
    def profile_atomicity():
        c=factory.verified()
        # Profile has no ID before creation; identify this synthetic account only through its known username, safely quoted letters.
        user_id=int(env.sql("SELECT id FROM users WHERE username='"+c.username+"'"))
        response=c.api.call('POST','/api/profile',{**PROFILE,'age':100,'height':100,'activity_level':'sedentary','training_days':0})
        assert response.status_code==400
        counts=[int(env.sql(f'SELECT COUNT(*) FROM {table} WHERE user_id={user_id}')) for table in ('user_profiles','plans','workout_plans','workout_days')]
        assert counts==[0,0,0,0]
        return {'response':400,'profile_plan_workout_day_counts':counts}
    results.check('DB-007','Database','Rejected derived nutrition leaves no partial profile/plan','Create synthetic user; invalid derived nutrition POST; inspect owned rows','400 and zero profile/plan/workout/day rows',profile_atomicity)
    def digest():
        cookie=a.api.session.cookies.get('session')
        raw=env.sql(f'SELECT token,token_hashed FROM sessions WHERE user_id={uid}').split('\t')
        assert raw[0]==hashlib.sha256(cookie.encode()).hexdigest() and raw[0]!=cookie and raw[1]=='1'
        return {'sha256_digest_matches':True,'raw_cookie_not_stored':True,'token_hashed':True}
    results.check('DB-008','Security','Session material is digested at rest','Compare digest in isolated DB to in-memory synthetic cookie','Digest matches; raw bearer value absent',digest)
    note='TM471B expanded persistence'
    assert a.api.call('POST','/api/logs/weight',{'weight':77.25,'note':note}).status_code==200
    before=a.api.get('/api/logs/weight','WeightLogs')
    def restart():
        env.restart(snapshot=True)
        actual=a.api.get('/api/logs/weight','WeightLogs')
        assert actual==before
        assert a.api.get('/api/profile','Profile')['UserID']==uid
        return {'profile_and_weight_unchanged':True,'existing_session_accepted_after_restart':True,'migration_repeat_succeeded':True}
    results.check('REL-001','Reliability','Persistence and session survive backend restart','Save weight/profile; restart unchanged backend with SQLite snapshot enabled; reuse cookie','Identical HTTP-visible records; repeated migration succeeds',restart)
    def snapshot_copy():
        mysql_count=int(env.sql('SELECT COUNT(*) FROM weight_logs'))
        sqlite_count=env.snapshot('SELECT COUNT(*) FROM weight_logs')[0][0]
        assert mysql_count==sqlite_count
        assert env.snapshot(f'SELECT weight_kg FROM weight_logs WHERE user_id={uid}')[0][0]==77.25
        counts={table:env.snapshot(f'SELECT COUNT(*) FROM {table}')[0][0] for table in TABLES-{'sessions'}}
        assert all(int(env.sql(f'SELECT COUNT(*) FROM {table}'))==count for table,count in counts.items())
        return {'tables_copied':len(counts),'weight_rows':sqlite_count,'known_weight':77.25}
    results.check('DB-009','SQLite snapshot','Actual startup copy matches isolated MySQL rows','Read generated cache.db and corresponding MySQL counts','12 copied tables agree; known weight matches',snapshot_copy)
    def snapshot_secrets():
        assert env.snapshot('SELECT COUNT(*) FROM sessions')[0][0]==0
        assert env.snapshot("SELECT COUNT(*) FROM users WHERE password_hash<>''")[0][0]==0
        path=Path(env.directory.name)/'data/cache.db'
        assert path.stat().st_mode & 0o777==0o600
        return {'session_rows':0,'nonblank_password_hash_rows':0,'file_mode':'0600'}
    results.check('DB-010','SQLite snapshot','Snapshot omits session secrets and blanks password hashes','Inspect aggregate credential counts and file permissions','No session rows/nonblank hashes; mode 0600',snapshot_secrets)
    def staleness():
        old=env.snapshot('SELECT COUNT(*) FROM weight_logs')[0][0]
        assert a.api.call('POST','/api/logs/weight',{'weight':77,'note':'after snapshot'}).status_code==200
        mysql=int(env.sql('SELECT COUNT(*) FROM weight_logs'))
        snapshot=env.snapshot('SELECT COUNT(*) FROM weight_logs')[0][0]
        assert snapshot==old and mysql==old+1
        assert a.api.get('/api/logs/weight','WeightLogs')[0]['Weight']==77
        return {'startup_snapshot_rows':old,'snapshot_rows_after_write':snapshot,'mysql_rows_after_write':mysql,'continuous_sync_implemented':False}
    results.check('DB-011','SQLite snapshot','Snapshot is not assumed to update continuously','HTTP write after snapshot; inspect both stores','MySQL/API updated; startup snapshot remains unchanged',staleness)
    def refresh():
        env.restart(snapshot=True)
        assert env.snapshot('SELECT COUNT(*) FROM weight_logs')[0][0]==int(env.sql('SELECT COUNT(*) FROM weight_logs'))
        assert env.snapshot('SELECT COUNT(*) FROM sessions')[0][0]==0
        return {'snapshot_refreshed_on_restart':True,'sessions_still_excluded':True}
    results.check('DB-012','SQLite snapshot','Restart refreshes snapshot without copying sessions','Second snapshot-enabled restart','Counts agree after refresh; sessions excluded',refresh)
    def isolation():
        assert b.api.get('/api/logs/weight','WeightLogs')==[]
        record=a.api.get('/api/logs/weight','WeightLogs')[0]
        assert b.api.call('QUERY','/api/logs/weight',{'id':record['ID']}).status_code==403
        return {'other_user_list_empty':True,'foreign_id_status':403}
    results.check('DB-013','Database','User data remains isolated across snapshot/restarts','Read own/foreign synthetic weight history','Other user list excludes owner data; foreign ID denied',isolation)
    def expiry():
        env.sql(f'UPDATE sessions SET created_at=DATE_SUB(CURRENT_TIMESTAMP,INTERVAL 25 HOUR) WHERE user_id={uid}')
        r=a.api.call('QUERY','/api/profile')
        assert r.status_code==401
        assert a.api.login(a).status_code==200
        assert a.api.call('QUERY','/api/profile').status_code==200
        return {'aged_session_status':401,'new_login_status':200,'method':'integration-only database timestamp adjustment, not natural wall-clock expiry'}
    results.check('REL-002','Reliability','Server rejects an expired stored session','Age only dedicated session 25 hours; read; reauthenticate','401 then successful fresh login/read',expiry)
    def failure_recovery():
        env.command(['docker','pause',env.container],timeout=15)
        try:
            start=time.monotonic();r=a.api.call('QUERY','/api/profile');elapsed=time.monotonic()-start
            assert r.status_code==503 and r.headers.get('Retry-After')=='5'
            assert 'Authentication service temporarily unavailable' in r.text
        finally:
            env.command(['docker','unpause',env.container],timeout=15)
        deadline=time.monotonic()+30
        while time.monotonic()<deadline:
            response=a.api.call('QUERY','/api/profile')
            if response.status_code==200:break
            time.sleep(1)
        assert response.status_code==200
        return {'paused_database_status':r.status_code,'failure_response_seconds':round(elapsed,6),'recovery_status':200,'same_cookie_reused':True}
    results.check('REL-003','Reliability','Database interruption yields bounded error and recovers','Pause only owned MySQL container; protected read; unpause and retry','503 with Retry-After then 200 with same session',failure_recovery)
    def missing_ai():
        env.restart(missing_ai=True)
        before=a.api.get('/api/chat','Chatbot')
        r=a.api.call('POST','/api/chat',{'message':'A synthetic warm-up question'})
        assert r.status_code==503 and r.json()['Chatbot']=='Chat service is not configured'
        assert a.api.get('/api/chat','Chatbot')==before
        env.restart()
        assert a.api.call('POST','/api/chat',{'message':'A synthetic warm-up question'}).status_code==200
        return {'missing_key_status':503,'input_not_persisted_when_unconfigured':True,'restored_provider_status':200}
    results.check('AI-CONFIG-001','KITO AI','Missing provider configuration is safe and recoverable','Restart with both provider keys empty; send/read; restore local provider','503 before persistence; normal reply after restoration',missing_ai,mode='INTEGRATION / SIMULATED AI')
    def log_safety():
        detected=runtime.diagnostics.get('verification_code_logged',False)
        assert not detected, 'Raw verification-code logging observed in isolated backend process; values discarded'
        return {'verification_code_logged':False}
    results.check('SEC-LOG-001','Security','Verification factors are not logged','Monitor isolated process during real registration to SMTP sink','No raw verification code in logs',log_safety,mode='RUNTIME LOG SECURITY')
    # Rate limiting uses an isolated source/session and deliberately does not use the paced wrapper.
    def rate_limit():
        statuses=[];retry=[]
        with requests.Session() as client:
            client.trust_env=False
            for _ in range(8):
                r=client.post(runtime.base_url+'/api/login',json={'username':'bbabsent','password':'Invalid!9'},timeout=10)
                statuses.append(r.status_code)
                if r.status_code==429:retry.append(r.headers.get('Retry-After'))
        assert 429 in statuses and retry and all(value=='1' for value in retry)
        time.sleep(1.7)
        r=client.post(runtime.base_url+'/api/login',json={'username':'bbabsent','password':'Invalid!9'},timeout=10)
        assert r.status_code==400
        return {'burst_statuses':statuses,'retry_after_values':retry,'status_after_refill':400}
    results.check('SEC-RATE-001','Security','Public rate limit rejects bursts and refills','Eight local wrong-login requests; wait 1.7 seconds; retry','At least one 429 with Retry-After; later credential validation resumes',rate_limit,mode='HTTP SECURITY')
    return a
