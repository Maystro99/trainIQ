import time
import pytest
from framework.cases import Case as C, matrix
from framework.client import Account

VALID = dict(username="bbvalidletters",email="valid@example.test",password="StrongPass9!")
INVALID = [
    ("missing-all",{}), ("username-missing",{**VALID,"username":""}),
    ("email-missing",{**VALID,"email":""}), ("password-missing",{**VALID,"password":""}),
    ("email-format",{**VALID,"email":"invalid-email"}),
    ("email-151-bytes",{**VALID,"email":"a"*138+"@example.test"}),
    ("weak-password",{**VALID,"password":"password"}),
    ("password-7",{**VALID,"password":"Aa!1234"}),
    ("password-73",{**VALID,"password":"Aa!1"+"a"*69}),
    ("no-uppercase",{**VALID,"password":"lowercase9!"}),
    ("no-lowercase",{**VALID,"password":"UPPERCASE9!"}),
    ("no-number",{**VALID,"password":"Password!!"}),
    ("no-symbol",{**VALID,"password":"Password99"}),
    ("username-2",{**VALID,"username":"ab"}),
    ("username-21",{**VALID,"username":"a"*21}),
    ("username-digit",{**VALID,"username":"user123"}),
    ("username-space",{**VALID,"username":"user name"}),
]
CASES = [C(f"REG-{i:03}","Registration",f"Reject {name}",payload,"400 Register; no account created", "invalid", "Boundary value / equivalence partitioning") for i,(name,payload) in enumerate(INVALID,1)]
for ident, action, objective, expected in [
    (101,"valid","Register a valid dedicated account","200 Register; mail captured in local SMTP sink"),
    (102,"duplicate-email","Reject an existing verified email","409"),
    (103,"duplicate-username","Reject an existing verified username","409"),
    (104,"correct","Accept correct six-digit verification code","201 Verify; credentials permit login"),
    (105,"incorrect","Reject an incorrect verification code","400 Invalid verification code; correct code remains usable"),
    (106,"unknown","Reject verification without a pending registration","400 No pending verification"),
    (107,"expired","Reject an expired verification code after real elapsed time","400 expiry/no pending; login still rejected"),
    (108,"cooldown","Reject immediate resend","403 Wait 30 seconds"),
    (109,"resend","Send replacement after cooldown","200 Resend; new verification code permits account creation"),
    (110,"attempts","Limit incorrect verification attempts","400 after five failures; correct code cannot bypass limit"),
    (111,"resend-unknown","Resend requires pending registration","400"),
    (112,"password-8","Accept minimum eight-byte password","200 registration and 201 verification"),
    (113,"password-72","Accept maximum 72-byte password","200 registration and 201 verification"),
]:
    CASES.append(C(f"REG-{ident}","Registration",objective,{"workflow":action},expected,action,"State transition / boundary value",mode="API + simulated SMTP"))

@matrix(CASES)
def test_registration(case, api, factory, runtime):
    action = case.action
    if action == "invalid":
        assert api.call("POST","/api/register",case.inputs).status_code == 400
        return
    if action in {"unknown","resend-unknown"}:
        endpoint = "/api/verify" if action == "unknown" else "/api/resend"
        payload = {"email":"absent@example.test"}
        if action == "unknown":
            payload["token"] = "000000"
        assert api.call("POST",endpoint,payload).status_code == 400
        return
    if action.startswith("duplicate"):
        a = factory.verified()
        b = Account(runtime)
        payload = b.payload()
        key = "email" if action == "duplicate-email" else "username"
        payload[key] = getattr(a,key)
        assert b.api.call("POST","/api/register",payload).status_code == 409
        return
    if action.startswith("password-"):
        a = Account(runtime)
        a.password = "Aa!12345" if action.endswith("8") else "Aa!1"+"a"*68
        runtime.redactor.register(a.password)
        assert a.api.call("POST","/api/register",a.payload()).status_code == 200
    else:
        a = factory.pending()
    code = factory.code(a)
    if action == "valid":
        assert len(code) == 6 and code.isdigit()
        return
    if action == "incorrect":
        wrong = "000000" if code != "000000" else "111111"
        r = a.api.call("POST","/api/verify",{"email":a.email,"token":wrong})
        assert r.status_code == 400 and "Invalid verification code" in r.text
    elif action == "expired":
        if runtime.skip_slow:
            pytest.skip("Slow verification expiry disabled explicitly with --skip-slow")
        time.sleep(92)
        r = a.api.call("POST","/api/verify",{"email":a.email,"token":code})
        assert r.status_code == 400
        assert "expired" in r.text.lower() or "No pending" in r.text
        assert a.api.login(a).status_code == 400
        return
    elif action == "cooldown":
        assert a.api.call("POST","/api/resend",{"email":a.email}).status_code == 403
        return
    elif action == "resend":
        if runtime.skip_slow:
            pytest.skip("Slow resend cooldown disabled explicitly with --skip-slow")
        time.sleep(31)
        assert a.api.call("POST","/api/resend",{"email":a.email}).status_code == 200
        code = factory.code(a)
    elif action == "attempts":
        wrong = "000000" if code != "000000" else "111111"
        for _ in range(5):
            assert a.api.call("POST","/api/verify",{"email":a.email,"token":wrong}).status_code == 400
        r = a.api.call("POST","/api/verify",{"email":a.email,"token":code})
        assert r.status_code == 400 and "Too many attempts" in r.text
        return
    r = a.api.call("POST","/api/verify",{"email":a.email,"token":code})
    assert r.status_code == 201
    assert a.api.login(a).status_code == 200
