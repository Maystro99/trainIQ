const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function loadTS(file, imports = {}, fetchMock) {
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
  new Function("require", "module", "exports", "fetch", outputText)(
    (name) => imports[name] ?? require(name),
    module,
    module.exports,
    fetchMock,
  );
  return module.exports;
}
const helpers = loadTS("pkg/global/activity.ts");
class APIError extends Error {
  constructor(status) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}
function activityAPI(request) {
  return loadTS("pkg/api/activity.ts", {
    "../global/activity": helpers,
    "./general": { API: request, APIError },
  });
}
function catalogAPI(request) {
  return loadTS("pkg/api/exercises.ts", { "./general": { API: request } });
}
const set = (ID, SetNumber = ID, WorkoutLogID = 7) => ({
  ID,
  WorkoutLogID,
  ExerciseID: 26,
  SetNumber,
  Reps: 12,
  Weight: 20,
  TimeStamp: "2026-10-22T12:00:00Z",
});

test("workout and set forms follow the backend's integer and decimal limits", () => {
  for (const value of ["1", "45", "2147483647"])
    assert.equal(helpers.positiveInteger(value), true);
  for (const value of ["", "0", "-1", "1.5", "1e2", "2147483648"])
    assert.equal(helpers.positiveInteger(value), false);
  for (const value of ["0", "0.01", "20.5", "9999.99"])
    assert.equal(helpers.validSetWeight(value), true);
  for (const value of ["", "-1", "10000", "1.001", "Infinity"])
    assert.equal(helpers.validSetWeight(value), false);
  assert.equal(
    helpers.nextSetNumber([set(1, 3), { ...set(2, 9), ExerciseID: 99 }], 26),
    4,
  );
});

test("saving a workout sends the exact creation contract once and does not invent an ID", async () => {
  const calls = [];
  const api = activityAPI(async (...args) => {
    calls.push(args);
    return { WorkoutLogs: "Operation Completed Successfully" };
  });
  assert.deepEqual(await api.saveWorkout(10, 45, "  Completed  "), {
    WorkoutLogs: "Operation Completed Successfully",
  });
  assert.deepEqual(calls, [
    [
      "/logs/workout",
      "POST",
      { workout_day_id: 10, duration_minutes: 45, note: "Completed" },
      { reportErrors: false },
    ],
  ]);
  let attempts = 0;
  await assert.rejects(
    activityAPI(async () => {
      attempts++;
      throw new Error("Disconnected after save");
    }).saveWorkout(10, 45, ""),
  );
  assert.equal(attempts, 1);
});

test("exercise sets preserve bodyweight and propagate conflicts without retrying or overwriting", async () => {
  let count = 0;
  const api = activityAPI(async (route, method, data) => {
    count++;
    assert.equal(route, "/logs/exercise");
    assert.equal(method, "POST");
    assert.deepEqual(data, {
      workout_log_id: 7,
      exercise_id: 26,
      set_number: 1,
      reps: 12,
      weight: 0,
    });
    throw new APIError(409);
  });
  await assert.rejects(api.saveExerciseSet(7, 26, 1, 12, 0), { status: 409 });
  assert.equal(count, 1);
});

test("full activity history uses descending ID pages and the workout-day filter", async () => {
  const calls = [];
  const api = activityAPI(async (route, method, data) => {
    calls.push([route, method, data]);
    return route === "/logs/weight"
      ? { WeightLogs: [{ ID: 9 }] }
      : route === "/logs/workout"
        ? { WorkoutLogs: [{ ID: 8 }] }
        : { ExerciseLogs: [{ ID: 7 }] };
  });
  await api.fetchActivityPage("weights", 10);
  await api.fetchActivityPage("workouts", 9, 2);
  await api.fetchActivityPage("sets", 8);
  assert.deepEqual(calls, [
    ["/logs/weight", "QUERY", { limit: 10, before: 10 }],
    ["/logs/workout", "QUERY", { limit: 10, before: 9, workout_day_id: 2 }],
    ["/logs/exercise", "QUERY", { limit: 10, before: 8 }],
  ]);
  await assert.rejects(
    activityAPI(async () => ({ WeightLogs: [{ ID: 10 }] })).fetchActivityPage(
      "weights",
      10,
    ),
  );
});

test("weight, workout and set detail selectors use the saved record ID", async () => {
  for (const [kind, route, envelope] of [
    ["weights", "/logs/weight", "WeightLogs"],
    ["workouts", "/logs/workout", "WorkoutLogs"],
    ["sets", "/logs/exercise", "ExerciseLogs"],
  ]) {
    const api = activityAPI(async (actualRoute, method, data) => {
      assert.equal(actualRoute, route);
      assert.equal(method, "QUERY");
      assert.deepEqual(data, { id: 7 });
      return { [envelope]: { ID: 7 } };
    });
    assert.equal((await api.fetchActivityRecord(kind, 7)).ID, 7);
  }
  await assert.rejects(
    activityAPI(async () => ({ WorkoutLogs: { ID: 8 } })).fetchActivityRecord(
      "workouts",
      7,
    ),
  );
});

test("workout session sets follow every page and reject another session's records", async () => {
  const calls = [];
  const api = activityAPI(async (_route, _method, data) => {
    calls.push(data);
    return {
      ExerciseLogs:
        data.before === 0
          ? Array.from({ length: 100 }, (_, index) => set(200 - index))
          : [set(100)],
    };
  });
  assert.equal((await api.fetchWorkoutSets(7)).length, 101);
  assert.deepEqual(calls, [
    { workout_log_id: 7, limit: 100, before: 0 },
    { workout_log_id: 7, limit: 100, before: 101 },
  ]);
  await assert.rejects(
    activityAPI(async () => ({
      ExerciseLogs: [set(1, 1, 8)],
    })).fetchWorkoutSets(7),
  );
});

test("deleted schedules preserve workout history while expired sessions still propagate", async () => {
  assert.deepEqual(
    await activityAPI(async () => {
      throw new APIError(404);
    }).fetchScheduledRows(10),
    [],
  );
  await assert.rejects(
    activityAPI(async () => {
      throw new APIError(401);
    }).fetchScheduledRows(10),
    { status: 401 },
  );
});

test("catalog paging uses its ascending lastId cursor and populates shared detail data", async () => {
  const calls = [];
  const api = catalogAPI(async (...args) => {
    calls.push(args);
    return {
      Exercises: [
        { ID: 26, Name: "Bench press", VideoURL: "https://example.com/video" },
      ],
    };
  });
  const page = await api.fetchCatalogPage("Chest", 20);
  assert.equal(
    (await api.fetchCatalogExercise(26)).VideoURL,
    "https://example.com/video",
  );
  assert.equal(page[0].Instructions, "");
  assert.equal(
    calls.length,
    1,
    "opening a listed exercise should reuse its catalog details",
  );
  assert.deepEqual(calls[0].slice(0, 3), [
    "/exercise",
    "QUERY",
    { muscle_group: "Chest", lastId: 20, steps: 20 },
  ]);
});

test("concurrent exercise lookups share a request and a mismatched exercise is rejected", async () => {
  let calls = 0;
  const api = catalogAPI(async (_route, _method, data) => {
    calls++;
    return { Exercises: { ID: data.id, Name: "Squat" } };
  });
  await Promise.all([
    api.fetchCatalogExercise(26),
    api.fetchCatalogExercise(26),
    api.fetchCatalogExercise(26),
  ]);
  assert.equal(calls, 1);
  await assert.rejects(
    catalogAPI(async () => ({
      Exercises: { ID: 99, Name: "Wrong exercise" },
    })).fetchCatalogExercise(26),
  );
});

test("API callers can present handled errors inline without changing default error reporting", async () => {
  const reported = [];
  const imports = {
    "../global/variables": { API_URL: "http://server/api" },
    "../errors/errorService": { showError: (error) => reported.push(error) },
    "../errors/formatError": {
      FormatError: (_body, status) => `HTTP ${status}`,
    },
  };
  const api = loadTS("pkg/api/general.ts", imports, async () => ({
    ok: false,
    status: 409,
    text: async () => '{"ExerciseLogs":"Conflict"}',
  }));
  await assert.rejects(
    api.API("/logs/exercise", "POST", {}, { reportErrors: false }),
    { status: 409 },
  );
  assert.equal(reported.length, 0);
  await assert.rejects(api.API("/logs/exercise", "POST", {}), { status: 409 });
  assert.equal(reported.length, 1);
});
