const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(file, imports = {}) {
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

const helpers = loadTypeScript("pkg/global/home.ts");
const exerciseHelpers = loadTypeScript("pkg/global/exercise.ts");
class APIError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}
const profile = { weight: 80, target_weight: 70, training_days: 3 };
const plan = { DailyCalories: 2000, Protien: 140, Carb: 220, Fat: 62 };

function homeAPI(override = async () => undefined) {
  const request = async (route, method, data) => {
    const result = await override(route, method, data);
    if (result !== undefined) return result;
    return {
      "/profile": { Profile: profile },
      "/plan": { Plan: plan },
      "/workout/days": { WorkoutDays: [] },
      "/logs/weight": { WeightLogs: [] },
      "/logs/workout": { WorkoutLogs: [] },
    }[route];
  };
  return loadTypeScript("pkg/api/home.ts", {
    "../global/home": helpers,
    "./exercises": loadTypeScript("pkg/api/exercises.ts", {
      "./general": { API: request },
    }),
    "./general": {
      APIError,
      API: request,
    },
  });
}

test("goal progress handles loss, gain, moving away, and passing the target", () => {
  assert.deepEqual(helpers.goalProgress(80, 75, 70), {
    percent: 50,
    remaining: 5,
  });
  assert.deepEqual(helpers.goalProgress(60, 65, 70), {
    percent: 50,
    remaining: 5,
  });
  assert.deepEqual(helpers.goalProgress(80, 85, 70), {
    percent: 0,
    remaining: 15,
  });
  assert.deepEqual(helpers.goalProgress(80, 68, 70), {
    percent: 100,
    remaining: 0,
  });
  assert.deepEqual(helpers.goalProgress(60, 72, 70), {
    percent: 100,
    remaining: 0,
  });
  assert.deepEqual(helpers.goalProgress(70, 70, 70), {
    percent: 100,
    remaining: 0,
  });
  assert.deepEqual(helpers.goalProgress(70, 72, 70), {
    percent: 0,
    remaining: 2,
  });
});

test("weight check-ins follow the existing API measurement limits", () => {
  for (const value of ["75", "75.5", "75.55", "0.01", "999.99", " 80 "])
    assert.equal(helpers.validWeight(value), true, value);
  for (const value of [
    "",
    " ",
    "0",
    "1000",
    "-5",
    "75.555",
    "1e2",
    "Infinity",
    "NaN",
    "75kg",
  ])
    assert.equal(helpers.validWeight(value), false, value);
});

test("weeks start on Monday and honor the API's UTC dates across year boundaries", () => {
  assert.equal(
    helpers.dateKey(new Date("2026-01-05T01:00:00+03:00")),
    "2026-01-04",
  );
  const week = helpers.weekDates(new Date("2026-01-04T23:00:00Z"));
  assert.equal(week[0], "2025-12-29");
  assert.equal(week[6], "2026-01-04");
});

test("weekly completion excludes older and future dates and deduplicates the same session", () => {
  const logs = [
    { WorkoutDayID: 1, CompletedDate: "2026-10-19" },
    { WorkoutDayID: 1, CompletedDate: "2026-10-19" },
    { WorkoutDayID: 2, CompletedDate: "2026-10-19" },
    { WorkoutDayID: 3, CompletedDate: "2026-10-18" },
    { WorkoutDayID: 4, CompletedDate: "2026-10-21" },
  ];
  assert.equal(
    helpers.weeklyWorkouts(logs, new Date("2026-10-20T12:00:00Z")),
    2,
  );
  assert.equal(helpers.weeklyWorkouts([], new Date("2026-10-20T12:00:00Z")), 0);
});

test("dashboard reads existing QUERY routes and distinguishes empty logs from failed reads", async () => {
  const api = homeAPI(async (route, method, data) => {
    assert.equal(method, "QUERY");
    if (route === "/logs/weight") assert.deepEqual(data, { limit: 1 });
  });
  const result = await api.fetchHome();
  assert.deepEqual(result.profile, profile);
  assert.deepEqual(result.plan, plan);
  assert.deepEqual(result.weights, []);
  assert.deepEqual(result.workouts, []);
  assert.equal(result.incomplete, false);
});

test("a failed metric preserves the profile and other available dashboard data", async () => {
  const api = homeAPI(async (route) => {
    if (route === "/logs/weight") throw new Error("Offline");
  });
  const result = await api.fetchHome();
  assert.equal(result.weights, null);
  assert.deepEqual(result.plan, plan);
  assert.deepEqual(result.workouts, []);
  assert.equal(result.incomplete, true);
});

test("malformed dashboard sections remain unavailable instead of crashing the screen or inventing empty data", async () => {
  for (const [route, body, section] of [
    ["/workout/days", { WorkoutDays: {} }, "days"],
    ["/logs/weight", { WeightLogs: {} }, "weights"],
    ["/logs/workout", { WorkoutLogs: {} }, "workouts"],
    ["/logs/weight", {}, "weights"],
    ["/workout/days", { WorkoutDays: [null] }, "days"],
    ["/logs/weight", { WeightLogs: [{ ID: 1, Weight: "bad", LogDate: "2026-10-22" }] }, "weights"],
    ["/plan", {}, "plan"],
  ]) {
    const result = await homeAPI(async (path) => path === route ? body : undefined).fetchHome();
    assert.equal(result[section], null, route);
    assert.equal(result.incomplete, true, route);
    assert.deepEqual(result.profile, profile);
  }
});

test("missing profiles and expired sessions propagate so navigation can recover", async () => {
  await assert.rejects(
    homeAPI(async (route) => {
      if (route === "/profile") throw new APIError(404);
    }).fetchHome(),
    { status: 404 },
  );
  await assert.rejects(
    homeAPI(async (route) => {
      if (route === "/logs/workout") throw new APIError(401);
    }).fetchHome(),
    { status: 401 },
  );
});

test("workout history follows pagination instead of undercounting a full first page", async () => {
  const today = helpers.dateKey();
  const page = Array.from({ length: 100 }, (_, index) => ({
    ID: 200 - index,
    CompletedDate: today,
    WorkoutDayID: index + 1,
    DurationMinutes: 30,
  }));
  const calls = [];
  const api = homeAPI(async (route, method, data) => {
    if (route !== "/logs/workout") return;
    calls.push(data);
    return {
      WorkoutLogs:
        data.before === 0
          ? page
          : [{ ID: 100, CompletedDate: today, WorkoutDayID: 101, DurationMinutes: 30 }],
    };
  });
  const result = await api.fetchHome();
  assert.deepEqual(calls, [
    { limit: 100, before: 0 },
    { limit: 100, before: 101 },
  ]);
  assert.equal(result.workouts.length, 101);
});

test("workout details keep prescriptions, instructions, equipment and videos together in exercise order", async () => {
  const api = homeAPI(async (route, method, data) => {
    assert.equal(method, "QUERY");
    if (route === "/workout/day/exercises") {
      assert.deepEqual(data, { workout_day_id: 7 });
      return {
        WorkoutDayExercises: [
          { ID: 1, ExerciseID: 10, ExerciseOrder: 2 },
          { ID: 2, ExerciseID: 11, ExerciseOrder: 1 },
        ],
      };
    }
    if (route === "/exercise")
      return {
        Exercises: {
          ID: data.id,
          Name: `Exercise ${data.id}`,
          Instructions: "Controlled movement",
          MuscleGroup: "Chest",
          Equipment: "Dumbbells",
          Difficulty: "Beginner",
          VideoURL:
            data.id === 11 ? "https://www.youtube.com/watch?v=example" : "",
        },
      };
  });
  const exercises = await api.fetchWorkoutExercises(7);
  assert.deepEqual(
    exercises.map((exercise) => exercise.Name),
    ["Exercise 11", "Exercise 10"],
  );
  assert.equal(exercises[0].Instructions, "Controlled movement");
  assert.equal(exercises[0].MuscleGroup, "Chest");
  assert.equal(exercises[0].Equipment, "Dumbbells");
  assert.equal(exercises[0].Difficulty, "Beginner");
  assert.equal(
    exercises[0].VideoURL,
    "https://www.youtube.com/watch?v=example",
  );
  assert.equal(exercises[1].VideoURL, "");
});

test("exercise guides show the assigned strength or cardio prescription", () => {
  assert.equal(
    exerciseHelpers.exercisePrescription({
      Minutes: "",
      SetsCount: 3,
      RepsText: "8-12",
      RestSeconds: 90,
    }),
    "3 sets · 8-12 reps · 90s rest",
  );
  assert.equal(
    exerciseHelpers.exercisePrescription({
      Minutes: "30-45",
      SetsCount: 0,
      RepsText: "",
      RestSeconds: 0,
    }),
    "30-45 min",
  );
});

test("video links accept web URLs and handle absent or unsupported links", () => {
  assert.equal(
    exerciseHelpers.exerciseVideoURL(
      " https://www.youtube.com/watch?v=example ",
    ),
    "https://www.youtube.com/watch?v=example",
  );
  assert.equal(
    exerciseHelpers.exerciseVideoURL("http://example.com/video"),
    "http://example.com/video",
  );
  for (const value of [
    "",
    "not a link",
    "javascript:alert(1)",
    "file:///tmp/video",
    "data:text/html,video",
  ])
    assert.equal(exerciseHelpers.exerciseVideoURL(value), null);
});
