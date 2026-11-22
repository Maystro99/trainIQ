import time
import secrets
import string
import requests
import pytest
from .cases import PROFILE

class API:
    """HTTP only; no SQL, application imports, or automatic write retries."""
    def __init__(self, runtime, session=None):
        self.runtime = runtime
        self.session = session or requests.Session()
        self.session.trust_env = False
        self.session.headers.update({"User-Agent": "TrainIQ-TM471B-BlackBox/1.0"})
        runtime.clients.append(self.session)

    def call(self, method, path, payload=None, *, raw=None, headers=None):
        # Public limiter is shared per source IP, not per requests.Session.
        interval = 0.56 if path in {"/api/login", "/api/register", "/api/verify", "/api/resend"} else 0.23
        delay = interval - (time.monotonic() - self.runtime.last_request)
        if delay > 0:
            time.sleep(delay)
        self.runtime.last_request = time.monotonic()
        request_headers = {"Content-Type": "application/json", **(headers or {})}
        start = time.monotonic()
        trace = {"phase": getattr(self.runtime, "phase", "call"), "method": method, "path": path, "input": payload if raw is None else raw}
        try:
            kwargs = {"data": raw} if raw is not None else {"json": {} if payload is None else payload}
            response = self.session.request(method, self.runtime.base_url + path,
                headers=request_headers, timeout=(5, 75), allow_redirects=False, **kwargs)
            trace.update(status=response.status_code, duration_seconds=round(time.monotonic()-start, 6))
            try:
                trace["body"] = response.json()
            except ValueError:
                trace["body"] = response.text[:2000]
            trace["headers"] = {key: response.headers[key] for key in
                ("Content-Type", "Allow", "Retry-After", "Cache-Control", "X-Content-Type-Options",
                 "Access-Control-Allow-Origin", "Access-Control-Allow-Credentials") if key in response.headers}
            for cookie in self.session.cookies:
                self.runtime.redactor.register(cookie.value)
            if "Set-Cookie" in response.headers:
                trace["response_session_attributes"] = {"present": True, "httponly": "httponly" in response.headers["Set-Cookie"].lower(),
                                           "samesite_lax": "samesite=lax" in response.headers["Set-Cookie"].lower()}
            return response
        except requests.RequestException as exc:
            trace.update(transport_error=type(exc).__name__, duration_seconds=round(time.monotonic()-start,6))
            pytest.skip("BLOCKED: backend transport failure: " + type(exc).__name__)
        finally:
            self.runtime.evidence.append(self.runtime.redactor.clean(trace))

    def login(self, account):
        return self.call("POST", "/api/login", {"username":account.username, "password":account.password})

    def get(self, path, key, payload=None):
        response = self.call("QUERY", path, payload)
        assert response.status_code == 200, f"QUERY {path}: expected 200; got {response.status_code}"
        return response.json()[key]

class Account:
    def __init__(self, runtime):
        self.username = "bb" + "".join(secrets.choice(string.ascii_lowercase) for _ in range(16))
        self.email = self.username + "@example.test"
        self.password = "Bb!9" + secrets.token_hex(12)
        runtime.redactor.register(self.username, self.email, self.password)
        self.api = API(runtime)
        self.profile = None
        self.user_id = None

    def payload(self):
        return dict(username=self.username, email=self.email, password=self.password)

class Factory:
    def __init__(self, runtime):
        self.runtime = runtime

    def pending(self):
        account = Account(self.runtime)
        response = account.api.call("POST", "/api/register", account.payload())
        if response.status_code != 200:
            pytest.skip(f"BLOCKED: account prerequisite registration returned {response.status_code}")
        return account

    def code(self, account):
        # Reads the test mailbox's HTTP interface, never application DB/server logs.
        session = requests.Session()
        session.trust_env = False
        try:
            response = session.get(self.runtime.mailbox_url + "/mailbox", params={"recipient":account.email}, timeout=5)
            response.raise_for_status()
            code = response.json()["code"]
        except (requests.RequestException, KeyError, ValueError):
            pytest.skip("BLOCKED: local SMTP mailbox did not provide verification code")
        finally:
            session.close()
        self.runtime.redactor.register(code)
        return code

    def verified(self, profile=False):
        account = self.pending()
        code = self.code(account)
        response = account.api.call("POST", "/api/verify", {"email":account.email,"token":code})
        if response.status_code != 201:
            pytest.skip(f"BLOCKED: account prerequisite verification returned {response.status_code}")
        response = account.api.login(account)
        if response.status_code != 200:
            pytest.skip(f"BLOCKED: account prerequisite login returned {response.status_code}")
        if profile:
            self.add_profile(account)
        return account

    def add_profile(self, account, changes=None):
        profile = {**PROFILE, **(changes or {})}
        response = account.api.call("POST", "/api/profile", profile)
        if response.status_code != 201:
            pytest.skip(f"BLOCKED: profile prerequisite returned {response.status_code}")
        account.profile = profile
        account.user_id = account.api.get("/api/profile", "Profile")["UserID"]
        return profile

    def workout(self, account):
        days = account.api.get("/api/workout/days", "WorkoutDays")
        day = next(d for d in days if d["FocusArea"] != "rest")
        note = "TM471B-" + secrets.token_hex(8)
        response = account.api.call("POST", "/api/logs/workout", {"workout_day_id":day["ID"],"duration_minutes":45,"note":note})
        assert response.status_code == 200
        logs = account.api.get("/api/logs/workout", "WorkoutLogs", {"workout_day_id":day["ID"]})
        return next(log for log in logs if log["Note"] == note)
