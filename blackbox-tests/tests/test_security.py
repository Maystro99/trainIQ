from framework.cases import Case as C, matrix, ROUTES, PUBLIC

CASES = []
for i,(path,method) in enumerate(((p,m) for p,methods in ROUTES.items() if p not in PUBLIC for m in methods),1):
    CASES.append(C(f"SEC-U{i:03}","Security",f"Anonymous {method} {path}",{"method":method,"path":path},"401; no protected data","unauthorized"))
for i,path in enumerate(ROUTES,1):
    CASES.append(C(f"SEC-O{i:03}","Security",f"Preflight {path}",{"method":"OPTIONS","path":path},"204 empty body; credentials and origin allowed","options","Positive"))
    CASES.append(C(f"SEC-M{i:03}","Security",f"Unsupported DELETE {path}",{"method":"DELETE","path":path},"405; Allow names implemented methods and OPTIONS","method"))
for i,token in enumerate(("short","0"*64,"A"*64,"a"*63,"a"*65),1):
    CASES.append(C(f"SEC-T{i:03}","Security","Invalid session cookie",{"token":token},"401; no profile","invalid-token","Boundary value"))
for i,(raw,content_type,status) in enumerate([
    ('{"weight":',"application/json",400),('null',"application/json",400),('[]',"application/json",400),
    ('{} {}',"application/json",400),('{"unknown":1}',"application/json",400),
    ('{}',"text/plain",415),('',"application/json",400),
    ('{"weight":'+('1'*33000)+'}',"application/json",413),
],1):
    CASES.append(C(f"SEC-J{i:03}","Security","Reject malformed/unsupported JSON",{"raw":raw,"content_type":content_type},f"{status}; no record written","json",options={"status":status}))
for i,action in enumerate(("weight","day","scheduled","workout","set","write-workout","write-set","logout","lists"),1):
    CASES.append(C(f"SEC-X{i:03}","Security",f"Deny cross-user {action} access",{"owner":"account A","caller":"account B","resource":action},"403 for explicit resource access; caller lists exclude owner data","cross-user","Decision table / authorization",options={"resource":action}))
CASES += [
    C("SEC-101","Security","Reject untrusted browser origin",{"Origin":"https://untrusted.example.test"},"403 without Access-Control-Allow-Origin","cors"),
    C("SEC-102","Security","Bearer authentication is unsupported",{"Authorization":"Bearer invalid"},"401 without session cookie","bearer"),
    C("SEC-103","Security","Sanitize rejected credential response",{"username":"' OR '1'='1","password":"Invalid!9"},"400 without SQL, stack traces, secrets or session cookie","injection"),
    C("SEC-104","Security","Missing resource returns a bounded error",{"id":2147483647},"404 JSON without internal error detail","missing"),
    C("SEC-105","Security","Authenticated profile cannot target another user",{"UserID":"<other account>"},"Profile remains scoped to caller regardless of ignored QUERY body","profile-owner"),
    C("SEC-106","Security","Responses prohibit caching and content sniffing",{},"Cache-Control=no-store; X-Content-Type-Options=nosniff","headers","Positive"),
]

@matrix(CASES)
def test_security(case, api, factory, runtime):
    action = case.action
    if action == "unauthorized":
        r = api.call(case.inputs["method"],case.inputs["path"])
        assert r.status_code == 401
        assert r.json() == {"Error":"Unauthorized"}
    elif action == "options":
        r = api.call("OPTIONS",case.inputs["path"],headers={"Origin":"http://localhost:8081","Access-Control-Request-Method":"QUERY"})
        assert r.status_code == 204 and r.content == b""
        assert r.headers["Access-Control-Allow-Origin"] == "http://localhost:8081"
        assert r.headers["Access-Control-Allow-Credentials"] == "true"
    elif action == "method":
        path = case.inputs["path"]
        client = api if path in PUBLIC else factory.verified().api
        r = client.call("DELETE",path)
        assert r.status_code == 405
        assert {m.strip() for m in r.headers["Allow"].split(",")} == {*ROUTES[path],"OPTIONS"}
    elif action == "invalid-token":
        api.session.cookies.set("session",case.inputs["token"])
        assert api.call("QUERY","/api/profile").status_code == 401
    elif action == "json":
        a = factory.verified()
        r = a.api.call("POST","/api/logs/weight",raw=case.inputs["raw"],headers={"Content-Type":case.inputs["content_type"]})
        assert r.status_code == case.options["status"]
        assert a.api.get("/api/logs/weight","WeightLogs") == []
    elif action == "cors":
        r = api.call("OPTIONS","/api/profile",headers=case.inputs)
        assert r.status_code == 403 and "Access-Control-Allow-Origin" not in r.headers
    elif action == "bearer":
        assert api.call("QUERY","/api/profile",headers=case.inputs).status_code == 401
    elif action == "injection":
        r = api.call("POST","/api/login",case.inputs)
        assert r.status_code == 400
        assert r.json() == {"Login":"Invalid Request Input"}
        assert not api.session.cookies.get("session")
        assert not any(s in r.text.lower() for s in ("select ","mysql","stack","password","bcrypt","panic"))
    elif action == "missing":
        a = factory.verified()
        r = a.api.call("QUERY","/api/logs/weight",case.inputs)
        assert r.status_code == 404 and r.json() == {"WeightLogs":"Couldn't Find The Resource"}
    elif action == "headers":
        r = api.call("QUERY","/api/profile")
        assert r.headers["Cache-Control"] == "no-store"
        assert r.headers["X-Content-Type-Options"] == "nosniff"
    elif action == "profile-owner":
        a,b = factory.verified(profile=True),factory.verified(profile=True)
        profile = b.api.get("/api/profile","Profile",{"UserID":a.user_id})
        assert profile["UserID"] == b.user_id and profile["UserID"] != a.user_id
    elif action == "cross-user":
        a,b = factory.verified(profile=True),factory.verified(profile=True)
        resource = case.options["resource"]
        day = a.api.get("/api/workout/days","WorkoutDays")[0]
        if resource == "day":
            r = b.api.call("QUERY","/api/workout/days",{"id":day["ID"]})
        elif resource == "scheduled":
            e = a.api.get("/api/workout/day/exercises","WorkoutDayExercises")[0]
            r = b.api.call("QUERY","/api/workout/day/exercises",{"id":e["ID"]})
        elif resource == "weight":
            assert a.api.call("POST","/api/logs/weight",{"weight":80,"note":"TM471B private"}).status_code == 200
            record = a.api.get("/api/logs/weight","WeightLogs")[0]
            r = b.api.call("QUERY","/api/logs/weight",{"id":record["ID"]})
        elif resource == "write-workout":
            r = b.api.call("POST","/api/logs/workout",{"workout_day_id":day["ID"],"duration_minutes":45})
        elif resource == "logout":
            r = b.api.call("POST","/api/logout",{"userId":a.user_id})
        else:
            log = factory.workout(a)
            if resource == "workout":
                r = b.api.call("QUERY","/api/logs/workout",{"id":log["ID"]})
            else:
                exercise = a.api.get("/api/exercise","Exercises",{"muscle_group":"Chest","steps":1})[0]
                payload = {"workout_log_id":log["ID"],"exercise_id":exercise["ID"],"set_number":1,"reps":10,"weight":0}
                if resource == "write-set":
                    r = b.api.call("POST","/api/logs/exercise",payload)
                else:
                    assert a.api.call("POST","/api/logs/exercise",payload).status_code == 200
                    entry = a.api.get("/api/logs/exercise","ExerciseLogs")[0]
                    if resource == "set":
                        r = b.api.call("QUERY","/api/logs/exercise",{"id":entry["ID"]})
                    else:
                        assert b.api.get("/api/logs/workout","WorkoutLogs") == []
                        assert b.api.get("/api/logs/exercise","ExerciseLogs") == []
                        assert b.api.get("/api/logs/weight","WeightLogs") == []
                        return
        assert r.status_code == 403
