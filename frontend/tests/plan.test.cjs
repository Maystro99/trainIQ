const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function loadTS(file, imports = {}) {
  const source = readFileSync(path.join(__dirname, "..", file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => imports[name] ?? require(name),
    module,
    module.exports,
  );
  return module.exports;
}

const home = loadTS("pkg/global/home.ts");
const helpers = loadTS("pkg/global/plan.ts", { "./home": home });
class APIError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}
const profile = {
  weight: 80,
  target_weight: 70,
  goal: "weight_loss",
  training_days: 4,
  place: "gym",
};
const nutrition = { DailyCalories: 2316, Protien: 128, Carb: 325, Fat: 56 };
const workout = { ID: 9, Type: "upper_lower", Goal: "weight_loss", Days: 4 };
const day = (ID, DayName, FocusArea, WorkoutPlanID = 9) => ({
  ID,
  DayName,
  FocusArea,
  WorkoutPlanID,
});

function planAPI(override = () => undefined) {
  return loadTS("pkg/api/plan.ts", {
    "./general": {
      APIError,
      API: async (route, method) => {
        assert.equal(method, "QUERY");
        const response = await override(route);
        return response === undefined
          ? {
              "/profile": { Profile: profile },
              "/plan": { Plan: nutrition },
              "/workout/plan": { WorkoutPlans: workout },
              "/workout/days": {
                WorkoutDays: [
                  day(20, "Monday", "upper"),
                  day(21, "Wednesday", "rest"),
                ],
              },
            }[route]
          : response;
      },
    },
  });
}

test("weekly training uses only the selected plan and orders Monday through Sunday", () => {
  const week = helpers.planWeek(
    [
      day(3, "Monday", "legs", 1),
      day(21, "Wednesday", "rest"),
      day(20, "Monday", "upper"),
    ],
    9,
    new Date("2026-10-21T12:00:00Z"),
  );
  assert.deepEqual(
    week.map((slot) => slot.name),
    helpers.weekdays,
  );
  assert.equal(week[0].day.ID, 20);
  assert.equal(
    week[1].day,
    null,
    "a missing session must not be invented as a rest day",
  );
  assert.equal(week[2].day.FocusArea, "rest");
  assert.equal(week[2].today, true);
  assert.equal(week.filter((slot) => slot.today).length, 1);
});

test("the plan week follows the existing UTC calendar across year boundaries", () => {
  const week = helpers.planWeek([], 9, new Date("2026-01-05T01:00:00+03:00"));
  assert.equal(week[0].date, "2025-12-29");
  assert.equal(week[6].date, "2026-01-04");
  assert.equal(week[6].today, true);
  assert.ok(week.every((slot) => slot.day === null));
});

test("plans read the backend envelopes and prescribed nutrition without recalculation", async () => {
  const result = await planAPI().fetchPlans();
  assert.deepEqual(result.profile, profile);
  assert.deepEqual(result.nutrition, nutrition);
  assert.deepEqual(result.workout, workout);
  assert.equal(result.days.length, 2);
  assert.deepEqual(result.unavailable, []);
});

test("missing plans are empty states while network failures preserve available sections", async () => {
  const missing = await planAPI((route) => {
    if (route === "/plan" || route === "/workout/plan") throw new APIError(404);
  }).fetchPlans();
  assert.equal(missing.nutrition, null);
  assert.equal(missing.workout, null);
  assert.deepEqual(missing.unavailable, []);

  const failed = await planAPI((route) => {
    if (route === "/plan") throw new Error("Offline");
  }).fetchPlans();
  assert.deepEqual(failed.workout, workout);
  assert.equal(failed.days.length, 2);
  assert.equal(failed.nutrition, null);
  assert.deepEqual(failed.unavailable, ["nutrition"]);
});

test("failed schedules and malformed responses do not become a fabricated empty plan", async () => {
  const result = await planAPI((route) => {
    if (route === "/workout/days") return { WorkoutDays: "unavailable" };
    if (route === "/plan") return {};
  }).fetchPlans();
  assert.deepEqual(result.unavailable, ["nutrition", "schedule"]);
  assert.deepEqual(result.days, []);
  assert.deepEqual(result.workout, workout);
});

test("missing profiles and expired sessions propagate for navigation", async () => {
  await assert.rejects(
    planAPI((route) => {
      if (route === "/profile") throw new APIError(404);
    }).fetchPlans(),
    { status: 404 },
  );
  for (const endpoint of [
    "/profile",
    "/plan",
    "/workout/plan",
    "/workout/days",
  ])
    await assert.rejects(
      planAPI((route) => {
        if (route === endpoint) throw new APIError(401);
      }).fetchPlans(),
      { status: 401 },
    );
});
