// All network calls stay in memory. No live account, email, or AI writes.
export function createAPI(overrides = {}) {
  const ago = (days) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  };
  const today = ago(0);
  const state = {
    profile: {
      ID: 17,
      UserID: 39,
      age: 25,
      gender: "male",
      height: 175,
      weight: 80,
      body_fat: "20",
      target_weight: 70,
      goal: "weight_loss",
      activity_level: "moderate",
      training_days: 4,
      place: "gym",
    },
    profileExists: true,
    loggedIn: false,
    rules: [],
    calls: [],
    unexpected: [],
    nutrition: { DailyCalories: 2316, Protien: 128, Carb: 325, Fat: 56 },
    workoutPlan: { ID: 9, Type: "upper_lower", Goal: "weight_loss", Days: 4 },
    days: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ].map((DayName, i) => ({
      ID: 10 + i,
      DayName,
      FocusArea: ["upper", "lower", "rest", "upper", "rest", "lower", "rest"][
        i
      ],
      WorkoutPlanID: 9,
    })),
    catalog: Array.from({ length: 25 }, (_, i) => ({
      ID: 26 + i,
      Name:
        i === 0
          ? "Barbell Bench Press"
          : i === 1
            ? "Dumbbell Press"
            : `Press variation ${26 + i}`,
      MuscleGroup: "Chest",
      Equipment: "Dumbbells",
      Difficulty: "Intermediate",
      ExerciseType: "gym",
      Instructions: "Move through a controlled range of motion.",
      VideoURL: "https://www.youtube.com/watch?v=4Y2ZdHCOXok",
    })).concat({
      ID: 201,
      Name: "Walking in Place",
      MuscleGroup: "Cardio",
      Equipment: "None",
      Difficulty: "Beginner",
      ExerciseType: "home",
      Instructions: "",
      VideoURL: "",
    }),
    weights: Array.from({ length: 25 }, (_, i) => ({
      ID: 250 - i,
      Weight: 78 + i * 0.05,
      LogDate: ago(i),
      Note: `Check-in ${i}`,
    })).concat({
      ID: 200,
      Weight: 82,
      LogDate: ago(400),
      Note: "Older check-in",
    }),
    workouts: [
      {
        ID: 500,
        WorkoutDayID: 10,
        DurationMinutes: 30,
        Note: "First session",
        CompletedDate: today,
        TimeStamp: `${today}T07:00:00Z`,
      },
    ],
    sets: [
      {
        ID: 600,
        WorkoutLogID: 500,
        ExerciseID: 26,
        SetNumber: 1,
        Reps: 10,
        Weight: 20,
        TimeStamp: `${today}T07:05:00Z`,
      },
    ],
    messages: Array.from({ length: 25 }, (_, i) => ({
      id: i + 1,
      sender: i % 2 ? "assistant" : "user",
      message: `Saved message ${i + 1}`,
      created_at: `${ago(1)}T08:${String(i).padStart(2, "0")}:00Z`,
    })),
    ...overrides,
  };
  const response = (body, status = 200) => ({
    ok: status < 400,
    status,
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  });
  const applyRule = async (rule) => {
    if (rule.wait) await rule.wait;
    if (rule.network) throw new TypeError("Simulated network failure");
    if (rule.status || rule.body !== undefined)
      return response(
        rule.body ?? { Error: "Simulated failure" },
        rule.status ?? 200,
      );
  };
  const fetch = jest.fn(async (url, options = {}) => {
    const route = url.slice(url.indexOf("/api/") + 4);
    const data = options.body ? JSON.parse(options.body) : {};
    const method = options.method;
    state.calls.push({ route, method, data, credentials: options.credentials });
    const rule = state.rules.find(
      (r) =>
        r.route === route &&
        (!r.method || r.method === method) &&
        (r.times ?? 1) > 0 &&
        (!r.match || Object.entries(r.match).every(([k, v]) => data[k] === v)),
    );
    if (rule) {
      rule.times = (rule.times ?? 1) - 1;
      if (!rule.after) {
        const res = await applyRule(rule);
        if (res) return res;
      }
    }
    const reply = async (body, status = 200) =>
      rule?.after
        ? ((await applyRule(rule)) ?? response(body, status))
        : response(body, status);
    if (route === "/register" && method === "POST")
      return reply({ Register: "Created" });
    if (route === "/resend" && method === "POST")
      return reply({ Resend: "Sent" });
    if (route === "/verify" && method === "POST")
      return reply({ Verify: "Verified" }, 201);
    if (route === "/login" && method === "POST") {
      state.loggedIn = true;
      return reply({ Login: "Success" });
    }
    if (!state.loggedIn) return reply({ Error: "Unauthorized" }, 401);
    if (route === "/logout" && method === "POST") {
      if (data.userId !== state.profile.UserID)
        return reply({ Error: "Forbidden" }, 403);
      state.loggedIn = false;
      return reply({ Logout: "Success" });
    }
    if (route === "/profile") {
      if (method === "POST") {
        state.profile = { ID: 17, UserID: 39, ...data };
        state.profileExists = true;
        return reply({ Profile: "Created" }, 201);
      }
      if (method === "QUERY")
        return state.profileExists
          ? reply({ Profile: state.profile })
          : reply({ Error: "Not found" }, 404);
    }
    if (method === "QUERY") {
      if (route === "/plan")
        return state.nutrition
          ? reply({ Plan: state.nutrition })
          : reply({ Error: "Not found" }, 404);
      if (route === "/workout/plan")
        return state.workoutPlan
          ? reply({ WorkoutPlans: state.workoutPlan })
          : reply({ Error: "Not found" }, 404);
      if (route === "/workout/days") return reply({ WorkoutDays: state.days });
      if (route === "/workout/day/exercises")
        return reply({
          WorkoutDayExercises: state.scheduled ?? [
            {
              ID: 1,
              WorkoutDayID: data.workout_day_id,
              ExerciseID: 26,
              SetsCount: 3,
              RepsText: "8-12",
              RestSeconds: 90,
              ExerciseOrder: 1,
              Minutes: "",
            },
            {
              ID: 2,
              WorkoutDayID: data.workout_day_id,
              ExerciseID: 27,
              SetsCount: 3,
              RepsText: "8-12",
              RestSeconds: 90,
              ExerciseOrder: 2,
              Minutes: "",
            },
          ],
        });
      if (route === "/exercise") {
        if (data.id) {
          const item = state.catalog.find((r) => r.ID === data.id);
          return item
            ? reply({ Exercises: item })
            : reply({ Error: "Not found" }, 404);
        }
        return reply({
          Exercises: state.catalog
            .filter(
              (r) =>
                r.MuscleGroup === data.muscle_group &&
                r.ID > (data.lastId || 0),
            )
            .sort((a, b) => a.ID - b.ID)
            .slice(0, data.steps || 50),
        });
      }
    }
    if (route === "/logs/weight" && method === "POST") {
      state.weights.unshift({
        ID: Math.max(0, ...state.weights.map((r) => r.ID)) + 1,
        Weight: data.weight,
        Note: data.note,
        LogDate: today,
      });
      return reply({ WeightLogs: "Saved" });
    }
    if (route === "/logs/workout" && method === "POST") {
      state.workouts.unshift({
        ID: Math.max(500, ...state.workouts.map((r) => r.ID)) + 1,
        WorkoutDayID: data.workout_day_id,
        DurationMinutes: data.duration_minutes,
        Note: data.note,
        CompletedDate: today,
        TimeStamp: new Date().toISOString(),
      });
      return reply({ WorkoutLogs: "Saved" });
    }
    if (route === "/logs/exercise" && method === "POST") {
      const existing = state.sets.find(
        (r) =>
          r.WorkoutLogID === data.workout_log_id &&
          r.ExerciseID === data.exercise_id &&
          r.SetNumber === data.set_number,
      );
      if (existing)
        return existing.Reps === data.reps && existing.Weight === data.weight
          ? reply({ ExerciseLogs: "Saved" })
          : reply({ Error: "Conflict" }, 409);
      state.sets.unshift({
        ID: Math.max(600, ...state.sets.map((r) => r.ID)) + 1,
        WorkoutLogID: data.workout_log_id,
        ExerciseID: data.exercise_id,
        SetNumber: data.set_number,
        Reps: data.reps,
        Weight: data.weight,
        TimeStamp: new Date().toISOString(),
      });
      return reply({ ExerciseLogs: "Saved" });
    }
    for (const [path, key, rows] of [
      ["/logs/weight", "WeightLogs", state.weights],
      ["/logs/workout", "WorkoutLogs", state.workouts],
      ["/logs/exercise", "ExerciseLogs", state.sets],
    ]) {
      if (route !== path || method !== "QUERY") continue;
      if (data.id) {
        const item = rows.find((r) => r.ID === data.id);
        return item
          ? reply({ [key]: item })
          : reply({ Error: "Not found" }, 404);
      }
      return reply({
        [key]: rows
          .filter(
            (r) =>
              (!data.before || r.ID < data.before) &&
              (!data.workout_day_id ||
                r.WorkoutDayID === data.workout_day_id) &&
              (!data.workout_log_id || r.WorkoutLogID === data.workout_log_id),
          )
          .sort((a, b) => b.ID - a.ID)
          .slice(0, data.limit || 50),
      });
    }
    if (route === "/chat" && method === "QUERY")
      return reply({
        Chatbot: state.messages
          .filter((r) => !data.before || r.id < data.before)
          .sort((a, b) => b.id - a.id)
          .slice(0, data.limit || 50),
      });
    if (route === "/chat" && method === "POST") {
      const id = Math.max(0, ...state.messages.map((r) => r.id)) + 1;
      const created_at = new Date().toISOString();
      const message =
        "## Today’s plan\n\n### Training\n- **Move** with control.\n- Rest between sets.\n\nStay consistent.";
      state.messages.push(
        { id, sender: "user", message: data.message, created_at },
        { id: id + 1, sender: "assistant", message, created_at },
      );
      return reply({ Chatbot: message });
    }
    state.unexpected.push({ route, method, data });
    return reply({ Error: "Unexpected route" }, 400);
  });
  return {
    state,
    fetch,
    calls: (route, method = "POST") =>
      state.calls.filter((c) => c.route === route && c.method === method),
  };
}

export function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
