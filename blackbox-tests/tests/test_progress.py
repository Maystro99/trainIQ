import pytest
from framework.cases import Case as C, matrix

CASES = [
    C("PRG-001","Progress","Add and retrieve weight record",{"weight":79.25,"note":"TM471B check-in"},"200; record returned by list and ID","weight","End-to-end"),
    C("PRG-002","Progress","Weight history persists after reauthentication",{"weight":79.25,"note":"TM471B persistence"},"Same record after new login","persist","End-to-end"),
    C("PRG-003","Progress","Descending exclusive weight pagination",{"weights":[80,79,78],"limit":2},"Newest two then older page without duplicates","paging","Boundary value"),
    C("PRG-004","Progress","Empty histories return arrays",{},"Weight/workout/exercise/chat histories return []","empty","Positive"),
    C("PRG-005","Progress","Workout and exercise history persists",{},"Saved workout and set returned after reauthentication","workout-history","End-to-end"),
    C("PRG-006","Progress","Update weight record",{},"No update operation is implemented","unsupported",mode="Unsupported feature"),
    C("PRG-007","Progress","Delete weight record",{},"No delete operation is implemented","unsupported",mode="Unsupported feature"),
]
for i,payload in enumerate([
    {},{"weight":-1,"note":"test"},{"weight":0,"note":"test"},{"weight":1000,"note":"test"},
    {"weight":80.001,"note":"test"},{"weight":80,"note":""},{"weight":80,"note":"   "},
    {"weight":80,"note":"a"*4001},{"weight":"eighty","note":"test"},
],101):
    CASES.append(C(f"PRG-{i}","Progress","Reject invalid weight log",payload,"400; history remains empty","invalid","Boundary value"))
for i,weight in enumerate((0.01,999.99),201):
    CASES.append(C(f"PRG-{i}","Progress","Accept weight storage boundary",{"weight":weight,"note":"TM471B boundary"},"200; value persists to two decimals","weight","Boundary value"))
for i,payload in enumerate(({"limit":101},{"limit":-1},{"before":-1},{"id":-1}),301):
    CASES.append(C(f"PRG-{i}","Progress","Reject invalid history cursor/limit",payload,"400","invalid-page","Boundary value"))
for i,changes in enumerate(({"set_number":0},{"reps":0},{"weight":-1},{"weight":10000},{"weight":1.001},{"exercise_id":0},{"workout_log_id":0}),401):
    CASES.append(C(f"PRG-{i}","Progress","Reject invalid exercise record",changes,"400; no set inserted","invalid-set","Boundary value"))

@matrix(CASES)
def test_progress(case, factory):
    action = case.action
    if action == "unsupported":
        pytest.skip("No update/delete route exists; unsupported methods are tested separately")
    a = factory.verified(profile=action in {"workout-history","invalid-set"})
    if action == "empty":
        for path,key in (("/api/logs/weight","WeightLogs"),("/api/logs/workout","WorkoutLogs"),("/api/logs/exercise","ExerciseLogs"),("/api/chat","Chatbot")):
            assert a.api.get(path,key) == []
    elif action in {"weight","persist"}:
        assert a.api.call("POST","/api/logs/weight",case.inputs).status_code == 200
        logs = a.api.get("/api/logs/weight","WeightLogs")
        assert len(logs) == 1 and logs[0]["Weight"] == case.inputs["weight"]
        assert logs[0]["Note"] == case.inputs["note"]
        if action == "persist":
            assert a.api.login(a).status_code == 200
        assert a.api.get("/api/logs/weight","WeightLogs",{"id":logs[0]["ID"]}) == logs[0]
    elif action == "invalid":
        assert a.api.call("POST","/api/logs/weight",case.inputs).status_code == 400
        assert a.api.get("/api/logs/weight","WeightLogs") == []
    elif action == "invalid-page":
        assert a.api.call("QUERY","/api/logs/weight",case.inputs).status_code == 400
    elif action == "paging":
        for weight in case.inputs["weights"]:
            assert a.api.call("POST","/api/logs/weight",{"weight":weight,"note":"TM471B paging"}).status_code == 200
        first = a.api.get("/api/logs/weight","WeightLogs",{"limit":2})
        second = a.api.get("/api/logs/weight","WeightLogs",{"limit":2,"before":first[-1]["ID"]})
        assert [r["Weight"] for r in first+second] == [78,79,80]
        assert len({r["ID"] for r in first+second}) == 3
    elif action in {"workout-history","invalid-set"}:
        log = factory.workout(a)
        e = a.api.get("/api/exercise","Exercises",{"muscle_group":"Chest","steps":1})[0]
        payload = {"workout_log_id":log["ID"],"exercise_id":e["ID"],"set_number":1,"reps":10,"weight":20}
        if action == "invalid-set":
            assert a.api.call("POST","/api/logs/exercise",{**payload,**case.inputs}).status_code == 400
            assert a.api.get("/api/logs/exercise","ExerciseLogs") == []
        else:
            assert a.api.call("POST","/api/logs/exercise",payload).status_code == 200
            assert a.api.login(a).status_code == 200
            assert a.api.get("/api/logs/workout","WorkoutLogs",{"id":log["ID"]}) == log
            sets = a.api.get("/api/logs/exercise","ExerciseLogs",{"workout_log_id":log["ID"]})
            assert len(sets) == 1 and sets[0]["Reps"] == 10 and sets[0]["Weight"] == 20
