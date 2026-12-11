const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function loadTS(file, imports = {}) {
  const { outputText } = ts.transpileModule(
    readFileSync(path.join(__dirname, "..", file), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    },
  );
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => imports[name] ?? require(name),
    module,
    module.exports,
  );
  return module.exports;
}
const home = loadTS("pkg/global/home.ts");
const helpers = loadTS("pkg/global/progress.ts", { "./home": home });
const now = new Date("2026-10-22T20:00:00Z");
const weight = (ID, LogDate, Weight = 78) => ({ ID, LogDate, Weight });
const workout = (
  ID,
  CompletedDate,
  WorkoutDayID = 10,
  DurationMinutes = 40,
) => ({ ID, CompletedDate, WorkoutDayID, DurationMinutes });
class APIError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}
const profile = { weight: 80, target_weight: 70, training_days: 4 };
function progressAPI(override = () => undefined) {
  return loadTS("pkg/api/progress.ts", {
    "../global/progress": helpers,
    "./general": {
      APIError,
      API: async (route, method, data) => {
        assert.equal(method, "QUERY");
        const result = await override(route, data);
        return result === undefined
          ? {
              "/profile": { Profile: profile },
              "/logs/weight": {
                WeightLogs: [
                  weight(2, "2026-10-22"),
                  weight(1, "2026-10-19", 79),
                ],
              },
              "/logs/workout": { WorkoutLogs: [workout(1, "2026-10-21")] },
              "/workout/days": { WorkoutDays: [] },
            }[route]
          : result;
      },
    },
  });
}

test("progress ranges include today and follow UTC across month and year boundaries", () => {
  assert.equal(helpers.periodStart(7, now), "2026-10-16");
  assert.equal(helpers.periodStart(30, now), "2026-09-23");
  assert.equal(
    helpers.periodStart(7, new Date("2026-01-01T01:00:00+03:00")),
    "2025-12-25",
  );
});

test("weight history preserves check-ins while the chart plots each one oldest first", () => {
  const logs = [
    weight(1, "2026-10-19", 80),
    weight(3, "2026-10-22", 78),
    weight(2, "2026-10-22", 79),
  ];
  assert.deepEqual(
    helpers.periodWeights(logs, 7, now).map((row) => row.ID),
    [3, 2, 1],
  );
  assert.deepEqual(
    helpers.chartWeights(logs, 7, now).map((row) => row.Weight),
    [80, 79, 78],
  );
  assert.equal(logs[0].ID, 1, "helpers must not mutate saved history");
});

test("current weight can come from before the selected period without inventing chart points", () => {
  const logs = [weight(10, "2026-10-23", 75), weight(9, "2026-09-01", 79)];
  assert.equal(helpers.latestWeight(logs, now).ID, 9);
  assert.deepEqual(helpers.chartWeights(logs, 7, now), []);
  assert.equal(helpers.latestWeight([], now), null);
});

test("workout counts and training minutes use the latest log per workout and date", () => {
  const rows = helpers.periodWorkouts(
    [
      workout(1, "2026-10-20", 10, 20),
      workout(3, "2026-10-20", 10, 45),
      workout(2, "2026-10-20", 11, 30),
      workout(4, "2026-10-01"),
      workout(5, "2026-10-23"),
    ],
    7,
    now,
  );
  assert.deepEqual(
    rows.map((row) => row.ID),
    [3, 2],
  );
  assert.equal(
    rows.reduce((sum, row) => sum + row.DurationMinutes, 0),
    75,
  );
  const week = helpers.workoutWeek(rows, now);
  assert.equal(week[1].completed, true);
  assert.equal(week[3].today, true);
  assert.equal(week[4].future, true);
  assert.equal(week[4].completed, false);
});

test("workout history retains distinct saved sessions even when summary counts are deduplicated", () => {
  const logs = [workout(1, "2026-10-20"), workout(2, "2026-10-20")];
  assert.equal(helpers.periodWorkouts(logs, 7, now).length, 1);
  assert.deepEqual(
    helpers.workoutHistory(logs, 7, now).map((log) => log.ID),
    [2, 1],
  );
});

test("progress reads the existing logs and distinguishes empty histories from failures", async () => {
  const result = await progressAPI().fetchProgress(30, now);
  assert.equal(result.range, 30);
  assert.deepEqual(result.profile, profile);
  assert.equal(result.weights.length, 2);
  assert.equal(result.workouts.length, 1);
  assert.equal(result.incomplete, false);
  const empty = await progressAPI((route) => {
    if (route === "/logs/weight") return { WeightLogs: [] };
    if (route === "/logs/workout") return { WorkoutLogs: [] };
  }).fetchProgress(7, now);
  assert.deepEqual(empty.weights, []);
  assert.deepEqual(empty.workouts, []);
  assert.equal(empty.incomplete, false);
});

test("progress follows ID pagination so a full page does not undercount the selected range", async () => {
  const calls = [];
  const result = await progressAPI((route, data) => {
    if (route !== "/logs/workout") return;
    calls.push(data);
    return {
      WorkoutLogs:
        data.before === 0
          ? Array.from({ length: 100 }, (_, index) =>
              workout(200 - index, "2026-10-22", index + 1),
            )
          : [workout(100, "2026-10-21", 200)],
    };
  }).fetchProgress(30, now);
  assert.deepEqual(calls, [
    { limit: 100, before: 0 },
    { limit: 100, before: 101 },
  ]);
  assert.equal(helpers.periodWorkouts(result.workouts, 30, now).length, 101);
});

test("pagination stops beyond the date window and rejects a stuck cursor", async () => {
  let count = 0;
  await progressAPI((route) => {
    if (route !== "/logs/weight") return;
    count++;
    return {
      WeightLogs: Array.from({ length: 100 }, (_, index) =>
        weight(200 - index, "2026-09-01"),
      ),
    };
  }).fetchProgress(7, now);
  assert.equal(count, 1);
  const stuck = await progressAPI((route) => {
    if (route === "/logs/weight")
      return {
        WeightLogs: Array.from({ length: 100 }, (_, index) =>
          weight(200 - index, "2026-10-22"),
        ),
      };
  }).fetchProgress(7, now);
  assert.equal(stuck.weights, null);
  assert.equal(stuck.incomplete, true);
  assert.equal(stuck.workouts.length, 1);
});

test("partial and malformed failures preserve other progress sections", async () => {
  const result = await progressAPI((route) => {
    if (route === "/logs/weight") return { WeightLogs: "offline" };
  }).fetchProgress(30, now);
  assert.equal(result.weights, null);
  assert.equal(result.workouts.length, 1);
  assert.equal(result.incomplete, true);
});

test("missing profiles and expired sessions propagate for navigation", async () => {
  await assert.rejects(
    progressAPI((route) => {
      if (route === "/profile") throw new APIError(404);
    }).fetchProgress(30, now),
    { status: 404 },
  );
  for (const endpoint of [
    "/profile",
    "/logs/weight",
    "/logs/workout",
    "/workout/days",
  ])
    await assert.rejects(
      progressAPI((route) => {
        if (route === endpoint) throw new APIError(401);
      }).fetchProgress(30, now),
      { status: 401 },
    );
});
