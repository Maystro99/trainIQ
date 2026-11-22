from framework.cases import Case as C, matrix

CASES = []
for i,(activity,days,split) in enumerate([
    ("sedentary",0,["cardio"]),("light",1,["full_body"]),("light",2,["full_body"]),
    ("moderate",3,["full_body"]),("moderate",4,["upper_lower"]),("moderate",5,["upper_lower_ppl"]),
    ("heavy",6,["push_pull_legs","pull_push_legs"]),("heavy",7,["bro_split"]),("athlete",7,["bro_split"])
],1):
    CASES.append(C(f"WOR-{i:03}","Workouts",f"Generate {days}-day {activity} schedule",{"activity_level":activity,"training_days":days},f"201; seven schedule entries with {days} active days; valid split; exercise references resolve","generate","Decision table / positive",options={"splits":split}))
CASES += [
    C("WOR-101","Workouts","Generate weight-gain home plan",{"goal":"weight_gain","place":"home"},"Workout plan retains goal; scheduled catalog exercise type is home","home","Equivalence partitioning"),
    C("WOR-102","Workouts","Retrieve individual schedule and exercise details",{},"200 with matching IDs and exercise metadata","details","Positive"),
    C("WOR-103","Workouts","Catalog uses exclusive ascending cursor",{"muscle_group":"Chest","steps":2},"Non-overlapping pages, ascending IDs, matching muscle group","catalog","Boundary value"),
    C("WOR-104","Workouts","Record completed workout and retrieve by ID",{"duration_minutes":45},"200; saved parent/day/duration accessible","record","End-to-end"),
    C("WOR-105","Workouts","Exercise set identical retry is idempotent",{"set_number":1,"reps":12,"weight":0},"Both writes return 200; one stored set","idempotent","State transition"),
    C("WOR-106","Workouts","Conflicting retry preserves original set",{"reps":"12 then 13"},"409 conflict; original reps stay 12","conflict","State transition"),
]
for i, payload in enumerate([
    {},{"workout_day_id":0,"duration_minutes":45},{"workout_day_id":-1,"duration_minutes":45},
    {"duration_minutes":0},{"duration_minutes":-1},{"duration_minutes":2147483648},{"note":"a"*4001}
],201):
    CASES.append(C(f"WOR-{i}","Workouts","Reject invalid completed workout",payload,"400; no workout added","invalid-workout","Boundary value"))
for i,payload in enumerate([
    {},{"muscle_group":"Chest","steps":101},{"muscle_group":"Chest","steps":-1},
    {"muscle_group":"Chest","lastId":-1},{"id":-1},
],301):
    CASES.append(C(f"WOR-{i}","Workouts","Reject invalid catalog filter",payload,"400","invalid-catalog"))

@matrix(CASES)
def test_workouts(case, factory):
    a = factory.verified()
    action = case.action
    if action == "generate":
        factory.add_profile(a,case.inputs)
        plan = a.api.get("/api/workout/plan","WorkoutPlans")
        assert plan["Days"] == case.inputs["training_days"]
        assert plan["Type"] in case.options["splits"]
        days = a.api.get("/api/workout/days","WorkoutDays")
        assert len(days) == 7 and len({d["DayName"] for d in days}) == 7
        assert sum(d["FocusArea"] != "rest" for d in days) == plan["Days"]
        exercises = a.api.get("/api/workout/day/exercises","WorkoutDayExercises")
        assert all(e["WorkoutDayID"] in {d["ID"] for d in days} for e in exercises)
        if plan["Days"]:
            assert exercises
            for day in days:
                if day["FocusArea"] != "rest":
                    assert any(e["WorkoutDayID"] == day["ID"] for e in exercises)
            e = exercises[0]
            assert a.api.get("/api/exercise","Exercises",{"id":e["ExerciseID"]})["ID"] == e["ExerciseID"]
        else:
            assert exercises == []
        return
    if action == "invalid-catalog":
        assert a.api.call("QUERY","/api/exercise",case.inputs).status_code == 400
        return
    factory.add_profile(a,case.inputs if action == "home" else None)
    if action == "home":
        assert a.api.get("/api/workout/plan","WorkoutPlans")["Goal"] == "weight_gain"
        scheduled = a.api.get("/api/workout/day/exercises","WorkoutDayExercises")
        assert scheduled
        for e in scheduled[:4]:
            details = a.api.get("/api/exercise","Exercises",{"id":e["ExerciseID"]})
            assert details["ExerciseType"] == "home"
    elif action == "details":
        day = a.api.get("/api/workout/days","WorkoutDays")[0]
        assert a.api.get("/api/workout/days","WorkoutDays",{"id":day["ID"]}) == day
        scheduled = a.api.get("/api/workout/day/exercises","WorkoutDayExercises",{"workout_day_id":day["ID"]})
        assert scheduled
        e = scheduled[0]
        assert a.api.get("/api/workout/day/exercises","WorkoutDayExercises",{"id":e["ID"]}) == e
        detail = a.api.get("/api/exercise","Exercises",{"id":e["ExerciseID"]})
        assert {"Name","MuscleGroup","Instructions","VideoURL","Equipment","Difficulty"} <= detail.keys()
        assert detail["Name"] and detail["Instructions"]
    elif action == "catalog":
        first = a.api.get("/api/exercise","Exercises",case.inputs)
        assert len(first) == 2
        second = a.api.get("/api/exercise","Exercises",{**case.inputs,"lastId":first[-1]["ID"]})
        assert second
        assert all(e["MuscleGroup"] == "Chest" for e in first+second)
        ids = [e["ID"] for e in first+second]
        assert ids == sorted(set(ids))
    elif action == "record":
        log = factory.workout(a)
        assert log["DurationMinutes"] == 45 and log["UserID"] == a.user_id
        assert a.api.get("/api/logs/workout","WorkoutLogs",{"id":log["ID"]}) == log
    elif action == "invalid-workout":
        day = a.api.get("/api/workout/days","WorkoutDays")[0]
        payload = {} if not case.inputs else {"workout_day_id":day["ID"],"duration_minutes":45,**case.inputs}
        assert a.api.call("POST","/api/logs/workout",payload).status_code == 400
        assert a.api.get("/api/logs/workout","WorkoutLogs") == []
    elif action in {"idempotent","conflict"}:
        log = factory.workout(a)
        e = a.api.get("/api/exercise","Exercises",{"muscle_group":"Chest","steps":1})[0]
        payload = {"workout_log_id":log["ID"],"exercise_id":e["ID"],"set_number":1,"reps":12,"weight":0}
        assert a.api.call("POST","/api/logs/exercise",payload).status_code == 200
        retry = {**payload,"reps":13} if action == "conflict" else payload
        assert a.api.call("POST","/api/logs/exercise",retry).status_code == (409 if action == "conflict" else 200)
        sets = a.api.get("/api/logs/exercise","ExerciseLogs",{"workout_log_id":log["ID"]})
        assert len(sets) == 1 and sets[0]["Reps"] == 12 and sets[0]["Weight"] == 0
        assert a.api.get("/api/logs/exercise","ExerciseLogs",{"id":sets[0]["ID"]}) == sets[0]
