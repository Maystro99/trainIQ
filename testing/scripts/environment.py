"""Lifecycle controls and SQL checks belong to integration testing, not API oracles."""
import os,subprocess,threading,time,sqlite3
from pathlib import Path
import requests
from framework.environment import IsolatedEnvironment

class Environment(IsolatedEnvironment):
    def sql(self,statement,allow_error=False):
        result=subprocess.run(['docker','exec','--env','MYSQL_PWD',self.container,'mysql','--protocol=tcp','--host=127.0.0.1','--user=root','--database=trainiq_blackbox','--batch','--raw','--skip-column-names','--execute',statement],
            env={**os.environ,'MYSQL_PWD':self.database_environment['MYSQL_PWD']},capture_output=True,text=True,timeout=30)
        if result.returncode and not allow_error:
            raise RuntimeError(self.runtime.redactor.text(result.stderr))
        return result if allow_error else result.stdout.strip()

    def restart(self,snapshot=False,missing_ai=False):
        if self.process:
            self.process.terminate();self.process.wait(timeout=15)
            self.log_thread.join(timeout=5);self.process.stdout.close()
        settings={**self.backend_environment,'SQLITE_SNAPSHOT':'true' if snapshot else 'false'}
        if missing_ai:
            settings.update(OPENAI_API='',OPENAI_API_KEY='')
        self.process=subprocess.Popen([self.binary],cwd=self.directory.name,env=settings,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        self.log_thread=threading.Thread(target=self.consume_logs,daemon=True);self.log_thread.start()
        deadline=time.monotonic()+45
        with requests.Session() as session:
            session.trust_env=False
            while time.monotonic()<deadline:
                if self.process.poll() is not None:
                    raise RuntimeError('Backend restart failed: '+' '.join(self.logs[-3:]))
                try:
                    if session.options(self.runtime.base_url+'/api/login',timeout=2).status_code==204:
                        return
                except requests.RequestException:
                    pass
                time.sleep(.3)
        raise RuntimeError('Backend restart readiness timed out')

    def snapshot(self,sql):
        path=Path(self.directory.name)/'data/cache.db'
        with sqlite3.connect(f'file:{path}?mode=ro',uri=True) as database:
            return database.execute(sql).fetchall()
