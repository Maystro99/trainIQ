import pytest
from framework.cases import Case as C, matrix, PROFILE

INVALID = [
    ("missing fields",{}), ("negative weight",{"weight":-1}), ("zero height",{"height":0}),
    ("age 12",{"age":12}), ("age 101",{"age":101}), ("invalid goal",{"goal":"maintenance"}),
    ("invalid gender",{"gender":"unknown"}), ("invalid place",{"place":"park"}),
    ("unknown activity",{"activity_level":"unknown"}), ("sedentary with training",{"activity_level":"sedentary","training_days":1}),
    ("moderate with two days",{"training_days":2}), ("negative days",{"training_days":-1}),
    ("eight days",{"training_days":8}), ("negative target",{"target_weight":-1}),
    ("body fat 100",{"body_fat":"100"}), ("body fat NaN",{"body_fat":"NaN"}),
    ("negative body fat",{"body_fat":"-1"}), ("precision over two decimals",{"weight":80.001}),
    ("weight 1000",{"weight":1000}), ("height 1000",{"height":1000}),
    ("derived macro energy exceeding calories",{"age":100,"height":100,"activity_level":"sedentary","training_days":0}),
]
CASES = [C(f"PRO-{i:03}","Profile",f"Reject {name}",({} if changes == {} else {**PROFILE,**changes}),"400; no profile or plans persisted", "invalid","Boundary value / decision table") for i,(name,changes) in enumerate(INVALID,1)]
CASES += [
    C("PRO-101","Profile","Create and retrieve all profile fields",PROFILE,"201 then 200 matching profile; generated plans accessible","create","End-to-end / positive"),
    C("PRO-102","Profile","Repeated creation preserves original profile",PROFILE,"409; original measurements unchanged","duplicate","State transition"),
    C("PRO-103","Profile","Profile persists after reauthentication",PROFILE,"200 with same persisted values after login","persist","End-to-end"),
    C("PRO-104","Profile","Read before profile creation",{},"404 resource absent","absent","Negative"),
    C("PRO-105","Profile","Profile editing workflow",{},"No profile update operation is implemented","update",mode="Unsupported feature"),
    C("PRO-106","Profile","Accept lower age boundary",{**PROFILE,"age":13},"201; age 13 returned","boundary","Boundary value"),
    C("PRO-107","Profile","Accept upper age boundary",{**PROFILE,"age":100,"goal":"weight_gain"},"201; age 100 returned","boundary","Boundary value"),
]

@matrix(CASES)
def test_profile(case, factory):
    if case.action == "update":
        pytest.skip("No update route: POST creates once and QUERY reads; unsupported DELETE is tested separately")
    a = factory.verified()
    if case.action == "absent":
        for path in ("/api/profile","/api/plan","/api/workout/plan"):
            assert a.api.call("QUERY",path).status_code == 404
        return
    response = a.api.call("POST","/api/profile",case.inputs)
    if case.action == "invalid":
        assert response.status_code == 400
        for path in ("/api/profile","/api/plan","/api/workout/plan"):
            assert a.api.call("QUERY",path).status_code == 404
        assert a.api.get("/api/workout/days","WorkoutDays") == []
        return
    assert response.status_code == 201
    original = a.api.get("/api/profile","Profile")
    for key, value in case.inputs.items():
        assert original[key] == value
    if case.action == "duplicate":
        assert a.api.call("POST","/api/profile",{**case.inputs,"weight":81}).status_code == 409
    elif case.action == "persist":
        assert a.api.login(a).status_code == 200
    assert a.api.get("/api/profile","Profile") == original
    assert a.api.call("QUERY","/api/plan").status_code == 200
    assert a.api.call("QUERY","/api/workout/plan").status_code == 200
