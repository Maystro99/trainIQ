const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function load(file, imports = {}, fetchMock) {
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
const errors = load("pkg/errors/formatError.ts");
const api = (fetchMock) =>
  load(
    "pkg/api/general.ts",
    {
      "../global/variables": { API_URL: "https://example.test/api/" },
      "../errors/formatError": errors,
      "../errors/errorService": { showError() {} },
    },
    fetchMock,
  );
const profile = load("pkg/validators/profile.ts");
const auth = load("pkg/validators/auth.ts", {
  "../errors/errorService": { showError() {} },
});
const validProfile = {
  age: "25",
  gender: "male",
  height: "175",
  weight: "80",
  body_fat: "20%",
  target_weight: "70",
  goal: "weight_loss",
  activity_level: "moderate",
  training_days: "4",
  place: "gym",
};

test("HTTP status survives proxy text and malformed JSON so expired sessions can recover", async () => {
  for (const status of [401, 403, 404, 409, 429, 502, 503]) {
    for (const body of [
      "Unauthorized",
      "<html>Proxy error</html>",
      "{broken",
      "",
    ]) {
      const client = api(async () => new Response(body, { status }));
      await assert.rejects(
        client.API("/profile", "QUERY"),
        (error) => error instanceof client.APIError && error.status === status,
      );
    }
  }
});
test("successful malformed JSON remains an unexpected-response failure", async () => {
  const client = api(async () => new Response("<html>Not JSON</html>"));
  await assert.rejects(client.API("/profile", "QUERY"), /unexpected response/);
});
test("API normalizes slashes, includes session credentials and sends read/write JSON correctly", async () => {
  const calls = [];
  const client = api(async (...args) => {
    calls.push(args);
    return new Response('{"ok":true}');
  });
  for (const method of ["QUERY", "POST", "GET", "HEAD"])
    await client.API("/profile", method, { id: 1 });
  for (const [url, options] of calls) {
    assert.equal(url, "https://example.test/api/profile");
    assert.equal(options.credentials, "include");
  }
  assert.equal(calls[0][1].body, '{"id":1}');
  assert.equal(calls[1][1].body, '{"id":1}');
  assert.equal(calls[2][1].body, undefined);
  assert.equal(calls[3][1].body, undefined);
});
test("network failure makes one attempt and gives a connection message", async () => {
  let calls = 0;
  const client = api(async () => {
    calls++;
    throw new TypeError("fetch failed");
  });
  await assert.rejects(
    client.API("/logs/weight", "POST", { weight: 75 }),
    /Couldn't connect/,
  );
  assert.equal(calls, 1);
});
test("registration validates Unicode letters, UTF-8 byte lengths and password classes", () => {
  for (const value of ["abc", "علي", "éé", "a".repeat(20)])
    assert.equal(auth.IsValidUsername(value), true, value);
  for (const value of [
    "ab",
    "user1",
    "user_name",
    "a".repeat(21),
    "ع".repeat(11),
  ])
    assert.equal(auth.IsValidUsername(value), false, value);
  assert.equal(auth.NormalizeAuthField(" \u2003İMANWAR\u00a0 "), "imanwar");
  assert.equal(auth.IsValidEmail("user+tag@example.test"), true);
  assert.equal(auth.IsValidEmail("invalid@address"), false);
  for (const value of ["Strong123!", "A1!".concat("é".repeat(34), "x")])
    assert.equal(auth.IsValidPassword(value), true);
  for (const value of [
    "weak",
    "alllower123!",
    "ALLUPPER123!",
    "NoNumbers!",
    "NoSymbols123",
    "A1!".concat("é".repeat(35)),
  ])
    assert.equal(auth.IsValidPassword(value), false);
});
test("profile field boundaries and decimal constraints prevent unsupported requests", () => {
  assert.deepEqual(profile.validateProfile(validProfile), {});
  for (const age of ["12", "101", "25.5", "1e2", ""])
    assert.ok(profile.validateProfile({ ...validProfile, age }).age);
  for (const field of ["height", "weight", "target_weight"]) {
    for (const value of ["0", "-1", "1000", "75.555", "1e2", "NaN", ""])
      assert.ok(
        profile.validateProfile({ ...validProfile, [field]: value })[field],
      );
    for (const value of ["0.01", "999.99"])
      assert.equal(
        profile.validateProfile({ ...validProfile, [field]: value })[field],
        undefined,
      );
  }
  for (const body_fat of ["-1", "100", "NaN", ""])
    assert.ok(profile.validateProfile({ ...validProfile, body_fat }).body_fat);
});
test("every activity level allows only its backend-supported training-day choices", () => {
  for (const activity of profile.activityLevels) {
    for (let day = 0; day <= 8; day++) {
      const errors = profile.validateProfile({
        ...validProfile,
        activity_level: activity.value,
        training_days: String(day),
      });
      assert.equal(
        !errors.training_days,
        activity.days.includes(day),
        `${activity.value}/${day}`,
      );
    }
  }
});
test("profile payload trims percent suffix and serializes measurements and days as numbers", () => {
  assert.deepEqual(
    profile.profilePayload({ ...validProfile, body_fat: " 20 % " }),
    {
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
  );
});
