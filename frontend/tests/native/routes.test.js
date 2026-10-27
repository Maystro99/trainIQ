import React from "react";
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  ScrollView,
} from "react-native";
import App from "../../App";
import { navigationRef } from "../../pkg/global/navigation";
import { createAPI, deferred } from "./fixture";

configure({ asyncUtilTimeout: 3000 });
let api;
let consoleErrors;
const observedOperations = new Set();
const originalFetch = global.fetch;
beforeEach(() => {
  api = createAPI();
  global.fetch = api.fetch;
  consoleErrors = jest.spyOn(console, "error");
});
afterEach(() => {
  cleanup();
  expect(api.state.unexpected).toEqual([]);
  expect(api.state.calls.every((c) => c.credentials === "include")).toBe(true);
  for (const call of api.state.calls)
    observedOperations.add(`${call.method} ${call.route}`);
  expect(consoleErrors).not.toHaveBeenCalled();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

const press = (text) =>
  fireEvent.press(screen.getByRole("button", { name: text }));
const fill = (label, value) =>
  fireEvent.changeText(screen.getByLabelText(label), value);
const text = (value) => screen.findByText(value);
async function tab(name) {
  fireEvent.press(screen.getByRole("tab", { name, exact: true }));
  await waitFor(() =>
    expect(screen.getByRole("tab", { name, exact: true })).toBeSelected(),
  );
}
async function login(overrides) {
  if (overrides) Object.assign(api.state, overrides);
  render(<App />);
  fill("Username", "testuser");
  fill("Password", "StrongPass123!");
  press("Sign in");
  await text("Quick actions");
}
async function workout() {
  await tab("Plan");
  await text("Upper / lower");
  fireEvent.press(screen.getByRole("tab", { name: /^Monday,/ }));
  press("View workout");
  await screen.findByLabelText(
    "View Barbell Bench Press instructions and video",
  );
}
async function session() {
  await workout();
  press("View this workout's history");
  fireEvent.press(
    await screen.findByRole("button", { name: /^Open 30 minute workout/ }),
  );
  await text("Add an exercise set");
  await waitFor(() =>
    expect(screen.getAllByText("Barbell Bench Press").length).toBeGreaterThan(
      0,
    ),
  );
}
async function closeSheets() {
  for (let i = 0; i < 8 && screen.queryByLabelText("Close"); i++) {
    fireEvent.press(screen.getByLabelText("Close"));
    await act(async () => {});
  }
  expect(screen.queryByLabelText("Close")).toBeNull();
}

test("native app boots into Login", async () => {
  render(<App />);
  expect(await screen.findByText("Welcome back")).toBeOnTheScreen();
});

test("Login handles invalid credentials and connection failure, then guards repeated submits", async () => {
  render(<App />);
  fill("Username", "testuser");
  fill("Password", "wrong");
  api.state.rules.push({ route: "/login", status: 400 });
  press("Sign in");
  await text("Incorrect username or password. Check them and try again.");
  api.state.rules.push({ route: "/login", network: true });
  press("Sign in");
  await text(/Couldn't connect to the server/);
  const request = deferred();
  api.state.rules.push({ route: "/login", wait: request.promise });
  press("Sign in");
  expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Signing in…" }));
  await act(async () => request.resolve());
  await text("Quick actions");
  expect(api.calls("/login")).toHaveLength(3);
});

test("Register normalizes credentials, rejects invalid fields and opens Verify with the normalized email", async () => {
  render(<App />);
  press("Create an account");
  await text("Start your journey");
  press("Create account");
  await text(/Your username needs 3–20 letters/);
  expect(api.calls("/register")).toHaveLength(0);
  fill("Username", " TestUser ");
  fill("Email", " User@Example.test ");
  fill("Password", "weak");
  press("Create account");
  await text(/Your password needs at least 8 characters/);
  expect(api.calls("/register")).toHaveLength(0);
  fill("Password", "StrongPass123!");
  press("Create account");
  await text("Check your inbox");
  expect(api.calls("/register")[0].data).toEqual({
    username: "testuser",
    email: "user@example.test",
    password: "StrongPass123!",
  });
  expect(navigationRef.getCurrentRoute()).toMatchObject({
    name: "Verify",
    params: { email: "user@example.test" },
  });
  press("Verify");
  await text("Enter the 6-digit code from your email.");
  expect(api.calls("/verify")).toHaveLength(0);
  fill("Verification code", "12a3456");
  expect(screen.getByLabelText("Verification code")).toHaveProp(
    "value",
    "123456",
  );
  press("Verify");
  await text("Welcome back");
  expect(api.calls("/verify")[0].data).toEqual({
    email: "user@example.test",
    token: "123456",
  });
});

test("Verify cooldown, resend, rejected code, and expired-registration recovery", async () => {
  render(<App />);
  press("Create an account");
  fill("Username", "testuser");
  fill("Email", "user@example.test");
  fill("Password", "StrongPass123!");
  press("Create account");
  await text("Check your inbox");
  expect(screen.getByRole("button", { name: /^Resend in/ })).toBeDisabled();
  fill("Verification code", "123456");
  api.state.rules.push({ route: "/verify", status: 400 });
  press("Verify");
  await text(/Some of the information you entered isn't valid/);
  const now = Date.now();
  jest.spyOn(Date, "now").mockImplementation(() => now + 31000);
  await screen.findByRole("button", { name: "Resend code" });
  press("Resend code");
  await text(/A new code has been sent/);
  expect(screen.getByLabelText("Verification code")).toHaveProp("value", "");
  Date.now.mockImplementation(() => now + 62000);
  await screen.findByRole("button", { name: "Resend code" });
  api.state.rules.push({
    route: "/resend",
    status: 400,
    body: { Resend: "Please register again" },
  });
  press("Resend code");
  await text("Please register again to receive a new verification code.");
  expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
  press("Register again");
  await text("Start your journey");
});

test("CreateProfile validates all four steps, retains values when going back, and generates plans", async () => {
  api.state.profileExists = false;
  render(<App />);
  fill("Username", "testuser");
  fill("Password", "StrongPass123!");
  press("Sign in");
  await text("Step 1 of 4");
  press("Next");
  await text("Enter a whole-number age from 13 to 100.");
  expect(api.calls("/profile")).toHaveLength(0);
  fill("Age (years)", "25");
  press("Gender");
  fireEvent.press(screen.getByRole("radio", { name: "Male" }));
  press("Next");
  await text("Step 2 of 4");
  fill("Height (cm)", "175");
  fill("Current weight (kg)", "80");
  fill("Body fat (%)", "20%");
  press("Next");
  await text("Step 3 of 4");
  press("Fitness goal");
  fireEvent.press(screen.getByRole("radio", { name: "Lose weight" }));
  fill("Target weight (kg)", "70");
  press("Next");
  await text("Step 4 of 4");
  press("Training location");
  fireEvent.press(screen.getByRole("radio", { name: "Home" }));
  press("Activity level");
  fireEvent.press(screen.getByRole("radio", { name: "Light (1–2 days/week)" }));
  press("Training days per week");
  fireEvent.press(screen.getByRole("radio", { name: "2 days" }));
  press("Back");
  expect(screen.getByLabelText("Target weight (kg)")).toHaveProp("value", "70");
  press("Next");
  press("Create profile");
  await text("Quick actions");
  expect(api.calls("/profile")[0].data).toEqual({
    age: 25,
    gender: "male",
    height: 175,
    weight: 80,
    body_fat: "20",
    target_weight: 70,
    goal: "weight_loss",
    activity_level: "light",
    training_days: 2,
    place: "home",
  });
});

test("Home shows loading, real summaries and all quick-navigation actions", async () => {
  const request = deferred();
  api.state.rules.push({ route: "/profile", wait: request.promise });
  render(<App />);
  fill("Username", "testuser");
  fill("Password", "StrongPass123!");
  press("Sign in");
  await text("Loading your overview…");
  await act(async () => request.resolve());
  await text("Quick actions");
  expect(screen.queryByText("Refresh overview")).toBeNull();
  await text(/2,316/);
  press("View plan");
  await text("Upper / lower");
  await tab("Home");
  await text("Quick actions");
  press("Ask KITO");
  await text("Saved message 25");
  await tab("Home");
  await text("Quick actions");
  fireEvent.press(screen.getByLabelText("Open your profile"));
  await text("Training preferences");
});

test("Home preserves available information on partial failure and retries; total failures also recover", async () => {
  await login({ rules: [{ route: "/plan", status: 503 }] });
  await text(/Some information couldn't be refreshed/);
  press("Try again");
  await waitFor(() =>
    expect(
      screen.queryByText(/Some information couldn't be refreshed/),
    ).toBeNull(),
  );
  await text(/2,316/);
  await tab("Plan");
  await text("Upper / lower");
  api.state.rules.push({ route: "/profile", network: true });
  await tab("Home");
  await text(/Your overview couldn't be loaded/);
  press("Try again");
  await text("Quick actions");
});

test("Weight check-in validates, blocks duplicate submissions and refreshes the home summary", async () => {
  await login();
  press("Log weight");
  fill("Current weight in kilograms", "-1");
  press("Save check-in");
  await text(/Enter a weight from/);
  expect(api.calls("/logs/weight")).toHaveLength(0);
  fill("Current weight in kilograms", "77.25");
  fill("Check-in note, optional", " Feeling stronger ");
  const request = deferred();
  api.state.rules.push({
    route: "/logs/weight",
    method: "POST",
    wait: request.promise,
  });
  press("Save check-in");
  expect(screen.getByLabelText("Close")).toBeDisabled();
  fireEvent.press(screen.getByRole("button", { name: "Saving check-in…" }));
  await act(async () => request.resolve());
  await text("Weight check-in saved.");
  expect(api.calls("/logs/weight")).toHaveLength(1);
  expect(api.calls("/logs/weight")[0].data).toEqual({
    weight: 77.25,
    note: "Feeling stronger",
  });
  await waitFor(() =>
    expect(screen.getAllByText("77.25 kg").length).toBeGreaterThan(0),
  );
});

test("Weight check-in warns about uncertain delivery and does not automatically retry", async () => {
  await login();
  press("Log weight");
  fill("Current weight in kilograms", "77");
  api.state.rules.push({
    route: "/logs/weight",
    method: "POST",
    after: true,
    network: true,
  });
  press("Save check-in");
  await text(/Check your weight history before submitting again/);
  expect(api.calls("/logs/weight")).toHaveLength(1);
  expect(api.state.weights[0].Weight).toBe(77);
});

test("Plan selects rest days; exercise guide keeps its prescription and opens the video", async () => {
  await login();
  await workout();
  fireEvent.press(
    screen.getByLabelText("View Barbell Bench Press instructions and video"),
  );
  await text("IN YOUR WORKOUT");
  await text(/3 sets · 8-12 reps · 90s rest/);
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  fireEvent.press(screen.getByLabelText("Watch Barbell Bench Press video"));
  await waitFor(() =>
    expect(openURL).toHaveBeenCalledWith(
      "https://www.youtube.com/watch?v=4Y2ZdHCOXok",
    ),
  );
  await closeSheets();
  fireEvent.press(screen.getByRole("tab", { name: /^Wednesday,/ }));
  await text("Rest & recharge");
  expect(screen.queryByRole("button", { name: "View workout" })).toBeNull();
});

test("Plan distinguishes missing plans from failed requests and retries only on demand", async () => {
  await login({ nutrition: null, workoutPlan: null, days: [] });
  await tab("Plan");
  await text("Your training plan isn't ready yet");
  expect(
    screen.queryByText(/Some of your plan couldn't be refreshed/),
  ).toBeNull();
  await tab("Home");
  await text("Quick actions");
  api.state.rules.push({ route: "/workout/days", status: 503 });
  await tab("Plan");
  await text(/Some of your plan couldn't be refreshed/);
  press("Try again");
  await waitFor(() =>
    expect(
      screen.queryByText(/Some of your plan couldn't be refreshed/),
    ).toBeNull(),
  );
});

test("Workout details handle empty and failed exercise lists with a working retry", async () => {
  await login({ scheduled: [] });
  await tab("Plan");
  await text("Upper / lower");
  fireEvent.press(screen.getByRole("tab", { name: /^Monday,/ }));
  press("View workout");
  await text("No exercises have been assigned to this workout yet.");
  await closeSheets();
  delete api.state.scheduled;
  api.state.rules.push({ route: "/workout/day/exercises", status: 503 });
  press("View workout");
  await text("Your exercises couldn't be loaded.");
  press("Try again");
  await screen.findByLabelText(
    "View Barbell Bench Press instructions and video",
  );
});

test("Workout recording validates and guards duplicate writes, then uses the selected saved session ID for sets", async () => {
  await login({ workouts: [], sets: [] });
  await workout();
  press("Log completed workout");
  press("Save completed workout");
  await text(/Enter your duration in whole minutes/);
  expect(api.calls("/logs/workout")).toHaveLength(0);
  fill("Workout duration in minutes", "45");
  fill("Workout note", " Completed test workout ");
  const request = deferred();
  api.state.rules.push({
    route: "/logs/workout",
    method: "POST",
    wait: request.promise,
  });
  press("Save completed workout");
  expect(screen.getByLabelText("Close")).toBeDisabled();
  await act(async () => request.resolve());
  await text(/Workout saved\. Open its session below/);
  fireEvent.press(
    await screen.findByRole("button", { name: /^Open 45 minute workout/ }),
  );
  await text("Add an exercise set");
  fireEvent.press(
    await screen.findByRole("button", { name: "Barbell Bench Press" }),
  );
  press("Save exercise set");
  await text(/Enter positive whole numbers/);
  expect(api.calls("/logs/exercise")).toHaveLength(0);
  fill("Reps", "12");
  fill("Weight (kg)", "0");
  press("Save exercise set");
  await text("Exercise set saved.");
  await text(/Bodyweight/);
  expect(api.calls("/logs/workout")).toHaveLength(1);
  expect(api.calls("/logs/workout")[0].data).toEqual({
    workout_day_id: 10,
    duration_minutes: 45,
    note: "Completed test workout",
  });
  expect(api.calls("/logs/exercise")[0].data).toEqual({
    workout_log_id: api.state.workouts[0].ID,
    exercise_id: 26,
    set_number: 1,
    reps: 12,
    weight: 0,
  });
});

test("Workout recording warns on uncertain delivery and does not retry automatically", async () => {
  await login();
  await workout();
  press("Log completed workout");
  fill("Workout duration in minutes", "45");
  api.state.rules.push({
    route: "/logs/workout",
    method: "POST",
    after: true,
    network: true,
  });
  press("Save completed workout");
  await text(/Check your workout history before submitting again/);
  expect(api.calls("/logs/workout")).toHaveLength(1);
});

test("Exercise sets reject conflicting values, advance set numbers and support a catalog exercise outside the schedule", async () => {
  await login();
  await session();
  fireEvent.press(screen.getByRole("button", { name: "Barbell Bench Press" }));
  fill("Set number", "1");
  fill("Reps", "12");
  fill("Weight (kg)", "22");
  press("Save exercise set");
  await text(/This set number already has different values/);
  expect(api.state.sets).toHaveLength(1);
  expect(api.state.sets[0].Weight).toBe(20);
  fill("Set number", "2");
  press("Save exercise set");
  await text("Exercise set saved.");
  await waitFor(() =>
    expect(screen.getByLabelText("Set number")).toHaveProp("value", "3"),
  );
  press("Choose from the exercise library");
  await text("Choose a muscle group");
  fireEvent.press(await screen.findByLabelText("View Press variation 29"));
  await screen.findByLabelText("Reps");
  fill("Reps", "8");
  fill("Weight (kg)", "10");
  press("Save exercise set");
  await text("Exercise set saved.");
  expect(api.state.sets[0]).toMatchObject({
    WorkoutLogID: 500,
    ExerciseID: 29,
    SetNumber: 1,
    Reps: 8,
    Weight: 10,
  });
});

test("Workout session read errors retry; deleted schedules preserve recorded sets", async () => {
  await login();
  await workout();
  api.state.rules.push({
    route: "/logs/workout",
    method: "QUERY",
    match: { id: 500 },
    status: 503,
  });
  press("View this workout's history");
  fireEvent.press(
    await screen.findByRole("button", { name: /^Open 30 minute workout/ }),
  );
  await text("This workout session couldn't be loaded.");
  api.state.rules.push({ route: "/workout/day/exercises", status: 404 });
  press("Try again");
  await text("Recorded exercise sets");
  await text(/10 reps/);
  await text("Add an exercise set");
});

test("Saved set with failed follow-up read is reported as saved and can reload without a duplicate POST", async () => {
  await login();
  await session();
  fireEvent.press(screen.getByRole("button", { name: "Barbell Bench Press" }));
  fill("Reps", "8");
  fill("Weight (kg)", "22");
  api.state.rules.push({
    route: "/logs/exercise",
    method: "QUERY",
    status: 503,
  });
  press("Save exercise set");
  await text(/The set was saved, but the recorded sets couldn't be refreshed/);
  expect(api.calls("/logs/exercise")).toHaveLength(1);
  press("Reload session");
  await text(/8 reps/);
  expect(api.calls("/logs/exercise")).toHaveLength(1);
});

test("Exercise library filters and pages, opens catalog guides without invented prescriptions and returns via Plan tab", async () => {
  await login();
  await tab("Plan");
  await text("Upper / lower");
  press("Explore the exercise library");
  await screen.findByLabelText("View Press variation 45");
  press("Load more exercises");
  await screen.findByLabelText("View Press variation 50");
  expect(
    api.calls("/exercise", "QUERY").some((c) => c.data.lastId === 45),
  ).toBe(true);
  fireEvent.press(screen.getByLabelText("View Barbell Bench Press"));
  await text("Video demonstration");
  expect(screen.queryByText("IN YOUR WORKOUT")).toBeNull();
  await closeSheets();
  press("Cardio");
  fireEvent.press(await screen.findByLabelText("View Walking in Place"));
  await text("Instructions aren't available for this exercise yet.");
  await text("A video isn't available for this exercise yet.");
  await closeSheets();
  press("Biceps");
  await text("No exercises are available for this muscle group yet.");
  await tab("Plan");
  await text("Upper / lower");
  expect(navigationRef.getCurrentRoute().name).toBe("Plan");
});

test("Exercise library loading errors retry and fast muscle selection ignores stale results", async () => {
  await login();
  await tab("Plan");
  await text("Upper / lower");
  api.state.rules.push({ route: "/exercise", status: 503 });
  press("Explore the exercise library");
  await text("The exercises couldn't be loaded.");
  press("Try again");
  await screen.findByLabelText("View Barbell Bench Press");
  const request = deferred();
  api.state.rules.push({
    route: "/exercise",
    match: { muscle_group: "Cardio" },
    wait: request.promise,
  });
  press("Cardio");
  press("Biceps");
  await text("No exercises are available for this muscle group yet.");
  await act(async () => request.resolve());
  expect(screen.queryByLabelText("View Walking in Place")).toBeNull();
});

test("Progress date ranges, chart accessibility, history and weight logging refresh", async () => {
  await login();
  await tab("Progress");
  await text("Weight trend");
  for (const days of [7, 30, 90]) {
    fireEvent.press(screen.getByRole("tab", { name: `Last ${days} days` }));
    await text(`Workouts · last ${days} days`);
  }
  const chart = await screen.findByLabelText("Weight trend in kilograms");
  fireEvent(chart, "accessibilityAction", {
    nativeEvent: { actionName: "decrement" },
  });
  expect(
    screen.getByLabelText("Weight trend in kilograms").props.accessibilityValue
      .text,
  ).not.toContain("78 kilograms,");
  fireEvent.press(screen.getByRole("tab", { name: "Completed workouts" }));
  await text("First session");
  fireEvent.press(
    screen.getByRole("button", { name: /^Open workout session from/ }),
  );
  await text("Recorded exercise sets");
  await closeSheets();
  press("Log weight");
  fill("Current weight in kilograms", "77.5");
  press("Save check-in");
  await text("Weight check-in saved.");
  expect(api.state.weights[0].Note).toBe("Progress check-in");
});

test("Progress empty and partial-failure states keep available data and offer retry", async () => {
  await login({ weights: [], workouts: [] });
  await tab("Progress");
  await text("Your trend starts with a check-in.");
  await text(/No weight check-ins recorded/);
  fireEvent.press(screen.getByRole("tab", { name: "Completed workouts" }));
  await text(/No completed workouts recorded/);
  await tab("Home");
  await text("Quick actions");
  api.state.rules.push({ route: "/logs/weight", status: 503 });
  await tab("Progress");
  await text(/Some progress data couldn't be refreshed/);
  await text("Weight check-ins unavailable");
  press("Try again");
  await waitFor(() =>
    expect(
      screen.queryByText(/Some progress data couldn't be refreshed/),
    ).toBeNull(),
  );
});

test("Activity history pages beyond 90 days and fetches individual weights, workouts and sets by saved ID", async () => {
  await login();
  await tab("Progress");
  await text("View all activity history");
  press("View all activity history");
  await text("Check-in 9");
  press("Load earlier records");
  await text("Check-in 19");
  press("Load earlier records");
  await text("Older check-in");
  fireEvent.press(screen.getByRole("button", { name: /^Open 78 kg,/ }));
  await text("Your note");
  expect(
    api.calls("/logs/weight", "QUERY").some((c) => c.data.id === 250),
  ).toBe(true);
  press("Back to history");
  await text("Check-in 9");
  press("Workouts");
  fireEvent.press(
    await screen.findByRole("button", { name: /^Open 30 minute workout/ }),
  );
  await text("Recorded exercise sets");
  press("Back to history");
  await text("First session");
  press("Exercise sets");
  fireEvent.press(
    await screen.findByRole("button", { name: /^Open Barbell Bench Press/ }),
  );
  await text("Open workout session");
  press("Open workout session");
  await text("Recorded exercise sets");
  expect(
    api.calls("/logs/exercise", "QUERY").some((c) => c.data.id === 600),
  ).toBe(true);
});

test("Activity history list, older-page and record read failures preserve data and retry", async () => {
  await login();
  await tab("Progress");
  await text("View all activity history");
  api.state.rules.push({ route: "/logs/weight", status: 503 });
  press("View all activity history");
  await text("Your history couldn't be loaded.");
  press("Try again");
  await text("Check-in 9");
  api.state.rules.push({ route: "/logs/weight", status: 503 });
  press("Load earlier records");
  await text("Your history couldn't be loaded.");
  expect(screen.getByText("Check-in 9")).toBeOnTheScreen();
  press("Try again");
  await text("Check-in 19");
  api.state.rules.push({
    route: "/logs/weight",
    match: { id: 250 },
    status: 404,
  });
  fireEvent.press(screen.getByRole("button", { name: /^Open 78 kg,/ }));
  await text("This record couldn't be loaded.");
  press("Try again");
  await text("Your note");
});

test("KITO loads ten at a time automatically at the top and stops when history is exhausted", async () => {
  await login();
  await tab("KITO");
  await text("Saved message 25");
  expect(screen.queryByText("Saved message 15")).toBeNull();
  const scroll = screen.UNSAFE_getByType(ScrollView);
  const event = (y) => ({
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 393, height: 2000 },
      layoutMeasurement: { width: 393, height: 600 },
    },
  });
  fireEvent.scroll(scroll, event(900));
  fireEvent.scroll(scroll, event(0));
  await text("Saved message 6");
  fireEvent(scroll, "contentSizeChange", 393, 4000);
  fireEvent.scroll(scroll, event(900));
  fireEvent.scroll(scroll, event(0));
  await text("Saved message 1");
  fireEvent(scroll, "contentSizeChange", 393, 5000);
  fireEvent.scroll(scroll, event(900));
  fireEvent.scroll(scroll, event(0));
  expect(api.calls("/chat", "QUERY").map((c) => c.data)).toEqual([
    { limit: 10 },
    { limit: 10, before: 16 },
    { limit: 10, before: 6 },
  ]);
  expect(screen.queryByText("Your conversation")).toBeNull();
});

test("KITO suggestions, invalid drafts, formatted replies, and per-send timezone offset", async () => {
  await login({ messages: [] });
  await tab("KITO");
  await text("Where would you like to start?");
  fireEvent.press(
    screen.getByLabelText("What should I focus on in my next workout?"),
  );
  expect(screen.getByLabelText("Message KITO")).toHaveProp(
    "value",
    "What should I focus on in my next workout?",
  );
  fill("Message KITO", "x".repeat(2001));
  expect(screen.getByLabelText("Send message")).toBeDisabled();
  fill("Message KITO", "   ");
  expect(screen.getByLabelText("Send message")).toBeDisabled();
  jest.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-180);
  fill("Message KITO", " What is my plan today? ");
  fireEvent.press(screen.getByLabelText("Send message"));
  await text("Stay consistent.");
  await waitFor(() => expect(api.calls("/chat", "QUERY")).toHaveLength(2));
  expect(api.calls("/chat")).toHaveLength(1);
  expect(api.calls("/chat")[0].data).toEqual({
    message: "What is my plan today?",
    utc_offset_minutes: 180,
  });
  expect(screen.queryByText(/##|\*\*Move\*\*/)).toBeNull();
});

test("KITO read failure retries and quota rejection restores the draft without retrying POST", async () => {
  await login();
  api.state.rules.push({ route: "/chat", method: "QUERY", status: 503 });
  await tab("KITO");
  await text(/Your conversation couldn't be refreshed/);
  press("Refresh conversation");
  await text("Saved message 25");
  api.state.rules.push({ route: "/chat", method: "POST", status: 429 });
  fill("Message KITO", "How should I train?");
  fireEvent.press(screen.getByLabelText("Send message"));
  await text(/Too many messages/);
  expect(screen.getByLabelText("Message KITO")).toHaveProp(
    "value",
    "How should I train?",
  );
  expect(api.calls("/chat")).toHaveLength(1);
});

test("KITO reconciles uncertain send delivery without duplicating a saved message", async () => {
  await login();
  await tab("KITO");
  await text("Saved message 25");
  api.state.rules.push({
    route: "/chat",
    method: "POST",
    after: true,
    network: true,
  });
  fill("Message KITO", "Recovery advice please");
  fireEvent.press(screen.getByLabelText("Send message"));
  await text("Stay consistent.");
  await waitFor(() => expect(screen.queryByText("Sending…")).toBeNull());
  expect(api.calls("/chat")).toHaveLength(1);
  expect(
    api.state.messages.filter((m) => m.message === "Recovery advice please"),
  ).toHaveLength(1);
});

test("KITO sync failure blocks further sends until saved conversation is refreshed", async () => {
  await login();
  await tab("KITO");
  await text("Saved message 25");
  api.state.rules.push({ route: "/chat", method: "QUERY", status: 503 });
  fill("Message KITO", "Recovery advice please");
  fireEvent.press(screen.getByLabelText("Send message"));
  await text(/We couldn't sync the saved conversation/);
  fill("Message KITO", "Another question");
  expect(screen.getByLabelText("Send message")).toBeDisabled();
  press("Refresh conversation");
  await waitFor(() =>
    expect(screen.getByLabelText("Send message")).toBeEnabled(),
  );
  expect(api.calls("/chat")).toHaveLength(1);
});

test("KITO reacts to iPhone keyboard show/hide and keeps keyboard avoidance enabled", async () => {
  const listeners = {};
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    (listeners[name] ??= []).push(listener);
    return { remove: jest.fn() };
  });
  await login();
  await tab("KITO");
  await text("Saved message 25");
  expect(screen.UNSAFE_getByType(KeyboardAvoidingView).props.behavior).toBe(
    "padding",
  );
  await act(async () => {
    for (const listener of listeners.keyboardWillShow ?? [])
      listener({ endCoordinates: { height: 300 } });
  });
  expect(screen.queryByRole("tab", { name: "Home" })).toBeNull();
  await act(async () => {
    for (const listener of listeners.keyboardDidShow ?? [])
      listener({ endCoordinates: { height: 300 } });
    for (const listener of listeners.keyboardWillHide ?? []) listener({});
  });
  expect(screen.getByRole("tab", { name: "Home" })).toBeOnTheScreen();
});

test("Profile failure retries, all details render, failed logout retries and successful logout resets navigation", async () => {
  await login();
  api.state.rules.push({ route: "/profile", status: 503 });
  await tab("Profile");
  await text("Your profile couldn't be loaded.");
  press("Try again");
  await text("Training preferences");
  await text("25 years");
  await text("175 cm");
  await text("20%");
  await text("4 / week");
  api.state.rules.push({ route: "/logout", status: 503 });
  press("Sign out");
  await text(/You couldn't be signed out/);
  press("Sign out");
  await text("Welcome back");
  expect(api.state.loggedIn).toBe(false);
  expect(api.calls("/logout")[0].data).toEqual({ userId: 39 });
  expect(navigationRef.canGoBack()).toBe(false);
  expect(screen.queryByRole("tab", { name: "Profile" })).toBeNull();
});

test.each(["Plan", "Progress", "Profile", "KITO"])(
  "%s sends expired sessions back to Login",
  async (route) => {
    await login();
    api.state.loggedIn = false;
    fireEvent.press(screen.getByRole("tab", { name: route }));
    await text("Welcome back");
    expect(screen.queryByRole("tab", { name: "Home" })).toBeNull();
  },
);

test("Expired session in a weight-check-in modal clears private UI and navigation history", async () => {
  await login();
  press("Log weight");
  fill("Current weight in kilograms", "77");
  api.state.loggedIn = false;
  press("Save check-in");
  await text("Welcome back");
  expect(screen.queryByLabelText("Close")).toBeNull();
  expect(navigationRef.canGoBack()).toBe(false);
});

test("A proxy text 401 preserves session-expiry navigation", async () => {
  await login();
  api.state.rules.push({
    route: "/profile",
    status: 401,
    body: "Unauthorized",
  });
  fireEvent.press(screen.getByRole("tab", { name: "Profile" }));
  await text("Welcome back");
});

test("Malformed overview sections preserve the screen and show retry instead of crashing", async () => {
  await login({
    rules: [
      { route: "/workout/days", body: { WorkoutDays: {} } },
      { route: "/logs/weight", body: { WeightLogs: {} } },
    ],
  });
  await text(/Some information couldn't be refreshed/);
  expect(screen.queryByText("This screen couldn't load.")).toBeNull();
  press("Try again");
  await waitFor(() =>
    expect(
      screen.queryByText(/Some information couldn't be refreshed/),
    ).toBeNull(),
  );
});

test("CreateProfile keeps entered values after a rejected save and allows retry", async () => {
  await login();
  await act(async () =>
    navigationRef.resetRoot({ index: 0, routes: [{ name: "CreateProfile" }] }),
  );
  await text("Step 1 of 4");
  fill("Age (years)", "25");
  press("Gender");
  fireEvent.press(screen.getByRole("radio", { name: "Female" }));
  press("Next");
  fill("Height (cm)", "165");
  fill("Current weight (kg)", "70");
  fill("Body fat (%)", "25");
  press("Next");
  press("Fitness goal");
  fireEvent.press(screen.getByRole("radio", { name: "Lose weight" }));
  fill("Target weight (kg)", "65");
  press("Next");
  api.state.rules.push({ route: "/profile", method: "POST", status: 400 });
  press("Create profile");
  await text(/Some of the information you entered isn't valid/);
  expect(screen.getByText("Step 4 of 4")).toBeOnTheScreen();
  press("Create profile");
  await text("Quick actions");
  expect(api.calls("/profile")).toHaveLength(2);
});

test("Verify opened without an email exposes recovery rather than a broken submit", async () => {
  render(<App />);
  await act(async () =>
    navigationRef.resetRoot({ index: 0, routes: [{ name: "Verify" }] }),
  );
  await text("Check your inbox");
  expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
  press("Register again");
  await text("Start your journey");
});

test("Profile without a saved profile redirects to profile setup", async () => {
  await login();
  api.state.profileExists = false;
  fireEvent.press(screen.getByRole("tab", { name: "Profile" }));
  await text("Step 1 of 4");
});

test("Weight check-in rejected by validation keeps editable values and succeeds on retry", async () => {
  await login();
  press("Log weight");
  fill("Current weight in kilograms", "77");
  api.state.rules.push({ route: "/logs/weight", method: "POST", status: 400 });
  press("Save check-in");
  await text("Your check-in wasn't saved. Check the details and try again.");
  expect(screen.getByLabelText("Current weight in kilograms")).toHaveProp(
    "value",
    "77",
  );
  press("Save check-in");
  await text("Weight check-in saved.");
  expect(api.calls("/logs/weight")).toHaveLength(2);
});

test("Video launch failure leaves the copyable link visible and provides recovery text", async () => {
  await login();
  await workout();
  fireEvent.press(
    screen.getByLabelText("View Barbell Bench Press instructions and video"),
  );
  await text("Video demonstration");
  jest
    .spyOn(Linking, "openURL")
    .mockRejectedValue(new Error("No video handler"));
  fireEvent.press(screen.getByLabelText("Watch Barbell Bench Press video"));
  await text(/The video couldn't be opened/);
  expect(
    screen.getByText("https://www.youtube.com/watch?v=4Y2ZdHCOXok"),
  ).toBeOnTheScreen();
});

test.each([
  "workout save",
  "set save",
  "chat send",
  "logout",
  "exercise library",
  "workout exercises",
  "profile creation",
])("Expired session during %s returns to Login", async (action) => {
  await login();
  if (action === "workout save") {
    await workout();
    press("Log completed workout");
    fill("Workout duration in minutes", "30");
    api.state.loggedIn = false;
    press("Save completed workout");
  }
  if (action === "set save") {
    await session();
    fireEvent.press(
      screen.getByRole("button", { name: "Barbell Bench Press" }),
    );
    fill("Reps", "8");
    fill("Weight (kg)", "20");
    api.state.loggedIn = false;
    press("Save exercise set");
  }
  if (action === "chat send") {
    await tab("KITO");
    await text("Saved message 25");
    fill("Message KITO", "Advice please");
    api.state.loggedIn = false;
    fireEvent.press(screen.getByLabelText("Send message"));
  }
  if (action === "logout") {
    await tab("Profile");
    await text("Sign out");
    api.state.loggedIn = false;
    press("Sign out");
  }
  if (action === "exercise library") {
    await tab("Plan");
    await text("Upper / lower");
    api.state.loggedIn = false;
    press("Explore the exercise library");
  }
  if (action === "workout exercises") {
    await tab("Plan");
    await text("Upper / lower");
    fireEvent.press(screen.getByRole("tab", { name: /^Monday,/ }));
    api.state.loggedIn = false;
    press("View workout");
  }
  if (action === "profile creation") {
    await act(async () =>
      navigationRef.resetRoot({
        index: 0,
        routes: [{ name: "CreateProfile" }],
      }),
    );
    await text("Step 1 of 4");
    fill("Age (years)", "25");
    press("Gender");
    fireEvent.press(screen.getByRole("radio", { name: "Male" }));
    press("Next");
    fill("Height (cm)", "175");
    fill("Current weight (kg)", "80");
    fill("Body fat (%)", "20");
    press("Next");
    press("Fitness goal");
    fireEvent.press(screen.getByRole("radio", { name: "Lose weight" }));
    fill("Target weight (kg)", "70");
    press("Next");
    api.state.loggedIn = false;
    press("Create profile");
  }
  await text("Welcome back");
  expect(screen.queryByLabelText("Close")).toBeNull();
});

test("All 20 user-facing backend operations are exercised by native route journeys", () => {
  expect([...observedOperations].sort()).toEqual(
    [
      "POST /login",
      "POST /register",
      "POST /verify",
      "POST /resend",
      "POST /logout",
      "POST /profile",
      "POST /logs/weight",
      "POST /logs/workout",
      "POST /logs/exercise",
      "POST /chat",
      "QUERY /profile",
      "QUERY /plan",
      "QUERY /workout/plan",
      "QUERY /workout/days",
      "QUERY /workout/day/exercises",
      "QUERY /exercise",
      "QUERY /logs/weight",
      "QUERY /logs/workout",
      "QUERY /logs/exercise",
      "QUERY /chat",
    ].sort(),
  );
});

test("Password visibility toggles without losing the typed password", async () => {
  render(<App />);
  fill("Password", "StrongPass123!");
  expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
  press("Show password");
  expect(screen.getByLabelText("Password")).toHaveProp(
    "secureTextEntry",
    false,
  );
  expect(screen.getByLabelText("Password")).toHaveProp(
    "value",
    "StrongPass123!",
  );
  press("Hide password");
  expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
});

test("Exercise filter only searches loaded exercises and keeps Load more reachable", async () => {
  await login();
  await tab("Plan");
  await text("Upper / lower");
  press("Explore the exercise library");
  await screen.findByLabelText("View Press variation 45");
  fill("Filter loaded exercises", "zzz-no-match");
  await text(/No matches in loaded exercises/);
  expect(screen.queryByLabelText("View Press variation 45")).toBeNull();
  press("Load more exercises");
  await waitFor(() =>
    expect(
      api.calls("/exercise", "QUERY").some((c) => c.data.lastId === 45),
    ).toBe(true),
  );
  fill("Filter loaded exercises", "variation 45");
  await screen.findByLabelText("View Press variation 45");
  expect(screen.queryByLabelText("View Press variation 29")).toBeNull();
});

test("Register shows password requirements live as they are met", async () => {
  render(<App />);
  press("Create an account");
  await text("Start your journey");
  expect(screen.getByLabelText("A digit, not met")).toBeOnTheScreen();
  fill("Password", "Abcdefg1");
  expect(screen.getByLabelText("A digit, met")).toBeOnTheScreen();
  expect(screen.getByLabelText("8–72 characters, met")).toBeOnTheScreen();
  expect(
    screen.getByLabelText("A symbol or punctuation, not met"),
  ).toBeOnTheScreen();
  fill("Password", "Abcdefg1!");
  expect(
    screen.getByLabelText("A symbol or punctuation, met"),
  ).toBeOnTheScreen();
});

test("Auth errors are plain-language and stay on the form", async () => {
  render(<App />);
  press("Create an account");
  fill("Username", "testuser");
  fill("Email", "user@example.test");
  fill("Password", "StrongPass123!");
  api.state.rules.push({
    route: "/register",
    status: 409,
    body: { Register: "Username or email already registered" },
  });
  press("Create account");
  await text(/already in use\. Try signing in/);
  fill("Username", "testusers");
  expect(screen.queryByText(/already in use/)).toBeNull();
  press("Create account");
  await text("Check your inbox");
  fill("Verification code", "123456");
  api.state.rules.push({
    route: "/verify",
    status: 400,
    body: { Verify: "Invalid verification code" },
  });
  press("Verify");
  await text("That code isn't right. Check your email and try again.");
});

test("Register fields only show an error for a value that is really invalid", async () => {
  render(<App />);
  press("Create an account");
  await text("Start your journey");
  fill("Email", "user@example.test");
  fireEvent(screen.getByLabelText("Email"), "blur");
  fireEvent(screen.getByLabelText("Username"), "blur");
  fireEvent(screen.getByLabelText("Password"), "blur");
  expect(screen.queryByText("Enter a valid email address.")).toBeNull();
  fill("Email", "not-an-email");
  fireEvent(screen.getByLabelText("Email"), "blur");
  await text("Enter a valid email address.");
  fill("Email", "user@example.test");
  expect(screen.queryByText("Enter a valid email address.")).toBeNull();
});

test("A user without a profile goes to profile creation without an error alert", async () => {
  api.state.profileExists = false;
  render(<App />);
  fill("Username", "testuser");
  fill("Password", "StrongPass123!");
  press("Sign in");
  await text("Step 1 of 4");
  expect(screen.queryByText(/couldn't find that/)).toBeNull();
  expect(screen.queryByLabelText(/Dismiss error/)).toBeNull();
});
