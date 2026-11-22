import hashlib
import os
import platform
import re
import secrets
import shutil
import socket
import subprocess
import tempfile
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
import requests
from .privacy import Redactor
from .services import BoundaryServices

ROOT = Path(__file__).resolve().parents[2]

@dataclass
class Runtime:
    base_url: str = ""
    mailbox_url: str = ""
    environment_error: str = ""
    ai_mode: str = "simulated"
    skip_slow: bool = False
    evidence: list = field(default_factory=list)
    clients: list = field(default_factory=list)
    last_request: float = 0
    redactor: Redactor = field(default_factory=Redactor)
    metadata: dict = field(default_factory=dict)
    diagnostics: dict = field(default_factory=dict)

def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",0))
        return sock.getsockname()[1]

class IsolatedEnvironment:
    def __init__(self,runtime):
        self.runtime = runtime
        self.container = None
        self.process = None
        self.services = None
        self.directory = None
        self.log_thread = None
        self.logs = []
        self.started_container = False

    def command(self,args,**kwargs):
        result = subprocess.run(args,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,**kwargs)
        if result.returncode:
            raise RuntimeError(f"Command {args[0]} failed ({result.returncode}): " + self.runtime.redactor.text(result.stdout[-2400:]))
        return result.stdout.strip()

    def start(self):
        runtime = self.runtime
        runtime.metadata.update(python=platform.python_version(),platform=platform.platform(),
            timezone="Asia/Bahrain",database="Disposable MySQL 8.0 Docker container with tmpfs storage",
            sqlite="Disabled; optional startup snapshot is not used by API reads/writes",
            smtp_boundary="SIMULATED local SMTP sink with HTTP mailbox; no internet email delivery",
            ai=("SIMULATED local Responses API boundary service" if runtime.ai_mode == "simulated" else "LIVE OpenAI API"),
            scope="HTTP API black-box; mobile UI excluded",
            source_revision=self.command(["git","rev-parse","HEAD"],cwd=ROOT),
            application_source_sha256=self.source_hash())
        for name in ("docker","go"):
            if not shutil.which(name):
                raise RuntimeError(f"Required executable missing: {name}")
        runtime.metadata["go"] = self.command(["go","version"],cwd=ROOT/"backend")
        self.command(["docker","info","--format","{{.ServerVersion}}"],timeout=20)
        if runtime.ai_mode == "live" and not os.environ.get("TRAINIQ_BLACKBOX_OPENAI_KEY","").strip():
            raise RuntimeError("Live mode requires TRAINIQ_BLACKBOX_OPENAI_KEY; production .env is never loaded by the harness")
        self.directory = tempfile.TemporaryDirectory(prefix="trainiq-blackbox-")
        password = secrets.token_urlsafe(24)
        smtp_password = secrets.token_urlsafe(24)
        runtime.redactor.register(password,smtp_password)
        db_port,server_port,smtp_port = free_port(),free_port(),free_port()
        self.services = BoundaryServices()
        self.services.start(smtp_port)
        runtime.mailbox_url = self.services.url
        env = os.environ.copy()
        # Remove all inherited provider and SMTP settings before explicit test configuration.
        for key in list(env):
            if key.startswith(("MYSQL_","SMTP_","OPENAI_")):
                env.pop(key)
        self.container = "trainiq-bb-" + secrets.token_hex(6)
        db_env = {"MYSQL_ROOT_PASSWORD":password,"MYSQL_DATABASE":"trainiq_blackbox","MYSQL_USER":"blackbox","MYSQL_PASSWORD":password}
        env.update(db_env)
        self.command(["docker","run","--detach","--rm","--name",self.container,
            "--label","trainiq.blackbox=true","--publish",f"127.0.0.1:{db_port}:3306",
            "--tmpfs","/var/lib/mysql:rw,size=1g", *sum((["--env",k] for k in db_env),[]), "mysql:8.0"],env=env,timeout=120)
        self.started_container = True
        runtime.metadata["mysql_image"] = self.command(["docker","inspect","--format","{{.Image}}",self.container])
        deadline = time.monotonic()+120
        while time.monotonic()<deadline:
            # Readiness only, not a test oracle; no table reads or writes in the harness.
            check = subprocess.run(["docker","exec","--env","MYSQL_PWD",self.container,
                "mysql","--protocol=tcp","--host=127.0.0.1","--user=blackbox","--database=trainiq_blackbox","--execute=SELECT 1"],
                stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=10,env={**env,"MYSQL_PWD":password})
            if check.returncode == 0:
                break
            time.sleep(1)
        else:
            raise RuntimeError("Disposable MySQL did not become ready within 120 seconds")
        binary = str(Path(self.directory.name)/"backend")
        self.command(["go","build","-o",binary,"."],cwd=ROOT/"backend",env=env,timeout=240)
        runtime.metadata["backend_binary_sha256"] = hashlib.sha256(Path(binary).read_bytes()).hexdigest()
        env.update(SERVER_PORT=str(server_port),MYSQL_HOST="127.0.0.1",MYSQL_PORT=str(db_port),
            APP_ENV="development",COOKIE_SECURE="false",SQLITE_SNAPSHOT="false",
            SMTP_HOST="localhost",SMTP_PORT=str(smtp_port),SMTP_FROM="blackbox@example.test",SMTP_PASSWORD=smtp_password,
            CORS_ALLOWED_ORIGINS="http://localhost:8081",API_MAX_IN_FLIGHT="100",AUTH_MAX_IN_FLIGHT="16",CHAT_MAX_IN_FLIGHT="32")
        key = os.environ.get("TRAINIQ_BLACKBOX_OPENAI_KEY","") if runtime.ai_mode == "live" else secrets.token_urlsafe(24)
        runtime.redactor.register(key)
        env.update(OPENAI_API_KEY=key,OPENAI_API="",OPENAI_BASE_URL=("https://api.openai.com/v1/" if runtime.ai_mode=="live" else self.services.url+"/v1/"))
        self.backend_environment = env.copy()
        self.database_environment = {**db_env, "MYSQL_PWD": password}
        self.binary = binary
        self.db_port = db_port
        # Empty cwd prevents godotenv.Load() from reading backend/.env.
        self.process = subprocess.Popen([binary],cwd=self.directory.name,env=env,
            stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
        self.log_thread = threading.Thread(target=self.consume_logs,daemon=True)
        self.log_thread.start()
        runtime.base_url = f"http://127.0.0.1:{server_port}"
        deadline = time.monotonic()+40
        with requests.Session() as session:
            session.trust_env = False
            while time.monotonic()<deadline:
                if self.process.poll() is not None:
                    raise RuntimeError("Isolated backend exited during startup: " + " ".join(self.logs[-5:]))
                try:
                    response = session.options(runtime.base_url+"/api/login",timeout=2)
                    if response.status_code == 204:
                        runtime.metadata.update(backend_url=runtime.base_url,preflight="OPTIONS /api/login returned 204; database readiness confirmed separately")
                        return
                except requests.RequestException:
                    pass
                time.sleep(0.25)
        raise RuntimeError("Isolated backend did not answer OPTIONS within 40 seconds")

    def consume_logs(self):
        for line in self.process.stdout:
            if re.search(r"token:\s*\d{6}",line):
                self.runtime.diagnostics["verification_code_logged"] = True
            line = re.sub(r"token:\s*\d{6}","token: [REDACTED]",line)
            line = re.sub(r"userId:\s*\d+","userId: [REDACTED]",line)
            self.logs.append(self.runtime.redactor.text(line.rstrip()))
            self.logs = self.logs[-100:]

    @staticmethod
    def source_hash():
        digest = hashlib.sha256()
        for base in (ROOT/"backend",ROOT/"frontend"):
            for directory, children, files in os.walk(base):
                children[:] = sorted(c for c in children if c not in {"node_modules","data",".expo","coverage",".git"})
                for name in sorted(files):
                    path = Path(directory)/name
                    if path.suffix in {".go",".mod",".sum",".ts",".tsx",".sql",".json",".cjs"}:
                        digest.update(str(path.relative_to(ROOT)).encode())
                        digest.update(path.read_bytes())
        return digest.hexdigest()

    def close(self):
        errors = []
        if self.process:
            self.process.terminate()
            try:
                self.process.wait(timeout=15)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=5)
            if self.log_thread:
                self.log_thread.join(timeout=5)
            self.process.stdout.close()
        if self.started_container:
            try:
                self.command(["docker","rm","--force",self.container],timeout=30)
            except Exception as exc:
                errors.append(str(exc))
        if self.services:
            try:
                self.services.close()
            except Exception as exc:
                errors.append(str(exc))
        for session in self.runtime.clients:
            session.close()
        if self.directory:
            self.directory.cleanup()
        self.runtime.metadata["cleanup"] = "Disposable backend, SMTP/AI services, MySQL container and tmpfs data removed" if not errors else errors
        self.runtime.metadata["source_unchanged_during_run"] = self.runtime.metadata.get("application_source_sha256") == self.source_hash()
        self.runtime.diagnostics["simulated_provider_requests"] = self.services.provider_calls if self.services else 0
        return errors
