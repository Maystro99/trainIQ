from framework.cases import Case as C, matrix

# Fixed hand-calculated oracles, not imports/calls to Go helpers.
# Male: 10*80 + 6.25*180 - 5*30 + 5 = 1780 kcal BMR.
# Female: same measurements -> 1614 kcal BMR.
# 20% body fat: lean mass 64 kg -> 370 + 21.6*64 = 1752.4 kcal BMR.
# Protein/fat rounded once, carbs floor remaining energy/4; truncate TDEE before goal adjustment.
ORACLES = [
    ("male-sedentary-loss",{"activity_level":"sedentary","training_days":0},1736,160,116,70),
    ("male-light-loss",{"activity_level":"light","training_days":2},2047,160,194,70),
    ("male-moderate-loss",{},2359,160,272,70),
    ("male-heavy-loss",{"activity_level":"heavy","training_days":6},2670,160,350,70),
    ("male-athlete-loss",{"activity_level":"athlete","training_days":7},2982,160,428,70),
    ("male-moderate-gain",{"goal":"weight_gain"},3159,160,472,70),
    ("female-moderate-loss",{"gender":"female"},2101,160,207,70),
    ("bodyfat-moderate-loss",{"body_fat":"20%"},2316,128,325,56),
    ("bodyfat-moderate-gain",{"body_fat":"20","goal":"weight_gain"},3116,128,525,56),
]
CASES = [C(f"NUT-{i:03}","Nutrition",f"Verify independent calorie/macro oracle: {name}",changes,
    f"DailyCalories={kcal}; Protien={p}; Carb={c}; Fat={f}; macro energy deficit 0..3 kcal", "oracle","Equivalence partitioning / independent arithmetic",options={"expected":(kcal,p,c,f)})
    for i,(name,changes,kcal,p,c,f) in enumerate(ORACLES,1)]
CASES.append(C("NUT-101","Nutrition","Repeated reads preserve saved nutrition plan",{},"Identical plan before and after reauthentication","persist","End-to-end"))

@matrix(CASES)
def test_nutrition(case, factory):
    a = factory.verified()
    factory.add_profile(a,case.inputs)
    plan = a.api.get("/api/plan","Plan")
    if case.action == "oracle":
        observed = tuple(plan[key] for key in ("DailyCalories","Protien","Carb","Fat"))
        assert observed == case.options["expected"], f"Expected {case.options['expected']}; observed {observed}"
        assert 0 <= plan["DailyCalories"]-(plan["Protien"]*4+plan["Carb"]*4+plan["Fat"]*9) <= 3
    else:
        assert a.api.login(a).status_code == 200
        assert a.api.get("/api/plan","Plan") == plan
