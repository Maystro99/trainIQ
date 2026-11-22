from framework.cases import Case as C, matrix
from framework.client import API

CASES = [
    C("AUTH-001","Authentication","Successful username login issues a protected session",{"username":"<dedicated account>","password":"<secret>"},"200 Login; HttpOnly SameSite=Lax session; protected QUERY accepted", "success", "Positive / end-to-end"),
    C("AUTH-002","Authentication","Incorrect password is rejected",{"password":"Incorrect!9"},"400; no session", "wrong"),
    C("AUTH-003","Authentication","Nonexistent account is rejected",{"username":"bbabsentaccount","password":"Incorrect!9"},"400; no session", "missing_account"),
    C("AUTH-004","Authentication","Missing credentials are rejected",{},"400; no session", "empty"),
    C("AUTH-005","Authentication","Empty credential strings are rejected",{"username":"","password":""},"400; no session", "empty"),
    C("AUTH-006","Authentication","Missing password is rejected",{"username":"bbabsentaccount"},"400; no session", "empty"),
    C("AUTH-007","Authentication","Missing username is rejected",{"password":"Incorrect!9"},"400; no session", "empty"),
    C("AUTH-008","Authentication","Email is not a supported login field",{"email":"invalid-email","password":"Incorrect!9"},"400 unknown field; login accepts username", "empty"),
    C("AUTH-009","Authentication","Logout invalidates a previously issued cookie",{"userId":"<own ID>"},"200 Logout; replayed cookie returns 401", "logout", "End-to-end / positive"),
    C("AUTH-010","Authentication","Second login replaces the first session",{},"new cookie works; old cookie returns 401", "replace", "State transition"),
    C("AUTH-011","Authentication","Changing User-Agent invalidates the session",{"User-Agent":"different-agent"},"401 for changed agent and replay with original agent", "agent", "State transition"),
    C("AUTH-012","Authentication","Cookie advertises a 24-hour expiry",{},"Max-Age=86400; expiry present", "expiry_header", "Boundary value analysis"),
    C("AUTH-013","Authentication","Wall-clock session expiry",{"wait":"24 hours"},"401 after 24-hour session lifetime", "expiry", mode="Manual / long-running"),
]

@matrix(CASES)
def test_auth(case, api, factory, runtime):
    action = case.action
    if action == "expiry":
        import pytest
        pytest.skip("24-hour wall-clock expiry requires a long-running environment; no DB clock manipulation is used")
    if action in {"empty", "missing_account"}:
        r = api.call("POST", "/api/login", case.inputs)
        assert r.status_code == 400
        assert not api.session.cookies.get("session")
        return
    a = factory.verified(profile=action == "logout")
    if action == "wrong":
        other = API(runtime)
        r = other.call("POST", "/api/login", {"username":a.username,"password":"Incorrect!9"})
        assert r.status_code == 400
        assert not other.session.cookies.get("session")
    elif action == "success":
        r = a.api.login(a)
        assert r.status_code == 200 and isinstance(r.json()["Login"], str)
        cookie = r.headers["Set-Cookie"].lower()
        assert "httponly" in cookie and "samesite=lax" in cookie
        assert a.api.call("QUERY", "/api/logs/weight").status_code == 200
    elif action == "expiry_header":
        r = a.api.login(a)
        assert "Max-Age=86400" in r.headers["Set-Cookie"]
        assert "expires=" in r.headers["Set-Cookie"].lower()
    elif action == "logout":
        old = a.api.session.cookies.get("session")
        r = a.api.call("POST", "/api/logout", {"userId":a.user_id})
        assert r.status_code == 200
        assert "max-age=0" in r.headers["Set-Cookie"].lower()
        a.api.session.cookies.set("session", old)
        assert a.api.call("QUERY", "/api/profile").status_code == 401
    elif action == "replace":
        old = API(runtime)
        old.session.cookies.update(a.api.session.cookies)
        assert a.api.login(a).status_code == 200
        assert old.call("QUERY", "/api/logs/weight").status_code == 401
        assert a.api.call("QUERY", "/api/logs/weight").status_code == 200
    elif action == "agent":
        assert a.api.call("QUERY", "/api/logs/weight", headers={"User-Agent":"different-agent"}).status_code == 401
        assert a.api.call("QUERY", "/api/logs/weight").status_code == 401
