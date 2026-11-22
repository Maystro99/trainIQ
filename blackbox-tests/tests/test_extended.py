"""Additional HTTP coverage reused by both the original and expanded runners."""
import time
import threading
from concurrent.futures import ThreadPoolExecutor
import requests
import pytest
from framework.cases import Case as C,matrix,PROFILE

CASES=[
 C("EXT-001","Reliability","Concurrent profile creation is serialized",PROFILE,"One 201, three 409; one complete observable plan and seven days","profile-race","Concurrency"),
 C("EXT-002","Reliability","Concurrent identical sets are idempotent",{"requests":4},"Four 200 responses; one saved set","set-race","Concurrency"),
 C("EXT-003","Security","PUT profile is unsupported",{"method":"PUT"},"405 and Allow POST, QUERY, OPTIONS","method"),
 C("EXT-004","Security","PATCH profile is unsupported",{"method":"PATCH"},"405 and Allow POST, QUERY, OPTIONS","method"),
 C("EXT-005","Security","GET profile is unsupported",{"method":"GET"},"405 and Allow POST, QUERY, OPTIONS","method"),
 C("EXT-006","Profile","Reject incorrectly typed profile age",{**PROFILE,"age":"thirty"},"400; profile absent","type"),
 C("EXT-007","KITO AI","Actual provider deadline maps to timeout",{"message":"[bb:timeout] A warm-up question"},"504; input persists without assistant message","timeout","Fault injection",mode="SIMULATED AI"),
 C("EXT-008","KITO AI","Malformed provider JSON is rejected",{"message":"[bb:malformed-json] A warm-up question"},"502; no successful/empty assistant reply","parse","Fault injection",mode="SIMULATED AI"),
]

def concurrent(api,runtime,path,payload):
    barrier=threading.Barrier(4)
    def send(_):
        with requests.Session() as session:
            session.trust_env=False
            session.headers.update(api.session.headers)
            session.cookies.update(api.session.cookies)
            barrier.wait(timeout=10)
            start=time.monotonic()
            r=session.post(runtime.base_url+path,json=payload,timeout=30)
            runtime.evidence.append(runtime.redactor.clean(dict(phase="call",method="POST",path=path,input=payload,status=r.status_code,body=r.json(),duration_seconds=time.monotonic()-start)))
            return r.status_code
    with ThreadPoolExecutor(max_workers=4) as pool:
        return list(pool.map(send,range(4)))

@matrix(CASES)
def test_extended(case,factory,runtime):
    if case.mode=="SIMULATED AI" and runtime.ai_mode!="simulated":
        pytest.skip("Fault injection is restricted to the simulated provider")
    a=factory.verified(profile=case.action=="set-race")
    if case.action=="profile-race":
        statuses=concurrent(a.api,runtime,"/api/profile",case.inputs)
        assert sorted(statuses)==[201,409,409,409]
        assert a.api.get("/api/profile","Profile")["weight"]==80
        assert len(a.api.get("/api/workout/days","WorkoutDays"))==7
        assert a.api.call("QUERY","/api/plan").status_code==200
    elif case.action=="set-race":
        log=factory.workout(a)
        exercise=a.api.get("/api/exercise","Exercises",{"muscle_group":"Chest","steps":1})[0]
        payload=dict(workout_log_id=log["ID"],exercise_id=exercise["ID"],set_number=1,reps=10,weight=0)
        assert concurrent(a.api,runtime,"/api/logs/exercise",payload)==[200]*4
        assert len(a.api.get("/api/logs/exercise","ExerciseLogs"))==1
    elif case.action=="method":
        r=a.api.call(case.inputs["method"],"/api/profile")
        assert r.status_code==405
        assert {x.strip() for x in r.headers["Allow"].split(',')}=={"POST","QUERY","OPTIONS"}
    elif case.action=="type":
        assert a.api.call("POST","/api/profile",case.inputs).status_code==400
        assert a.api.call("QUERY","/api/profile").status_code==404
    else:
        r=a.api.call("POST","/api/chat",case.inputs)
        assert r.status_code==(504 if case.action=="timeout" else 502)
        messages=a.api.get("/api/chat","Chatbot")
        assert len(messages)==1 and messages[0]["sender"]=="user"
