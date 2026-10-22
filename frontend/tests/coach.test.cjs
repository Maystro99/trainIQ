const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function loadTS(file, dependency = {}, date = Date) {
  const source = readFileSync(path.join(__dirname, file), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", "Date", outputText)(
    () => dependency, module, module.exports, date,
  );
  return module.exports;
}

function coachAPI(request = async () => ({ Chatbot: [] })) {
  return loadTS("../pkg/api/coach.ts", { API: request });
}

const message = (id, sender = "user") => ({
  id, sender, message: `Message ${id}`, created_at: "2026-10-19T10:00:00Z",
});

test("chat validation matches Unicode limits, visible text, and permitted whitespace", () => {
  const api = coachAPI();
  for (const value of ["Hello", "مرحبا", "🏋️", "First line\nSecond\tline", "😀".repeat(2000)])
    assert.equal(api.validMessage(value), true);
  for (const value of ["", " \r\n\t", "\u200b\u200d", "\u0000Hi", "Hi\u007f", "\ud800", "😀".repeat(2001)])
    assert.equal(api.validMessage(value), false);
  assert.equal(api.messageLength(" 😀 "), 1);
});

test("history requests 10 messages per page with the authenticated QUERY contract and an ID cursor", async () => {
  const calls = [];
  const api = coachAPI(async (...args) => {
    calls.push(args);
    return { Chatbot: [message(7), message(8, "assistant")] };
  });
  assert.equal((await api.fetchChatHistory()).length, 2);
  await api.fetchChatHistory(7);
  assert.deepEqual(calls, [
    ["/chat", "QUERY", { limit: 10 }],
    ["/chat", "QUERY", { limit: 10, before: 7 }],
  ]);
});

test("an empty saved history is distinct from a malformed server response", async () => {
  assert.deepEqual(await coachAPI().fetchChatHistory(), []);
  for (const response of [null, {}, { Chatbot: "Unavailable" }, { Chatbot: [null] },
    { Chatbot: [{ ...message(1), sender: "system" }] },
    { Chatbot: [{ ...message(1), created_at: "not a date" }] },
    { Chatbot: [{ ...message(1), id: "1" }] }]) {
    await assert.rejects(coachAPI(async () => response).fetchChatHistory(), /couldn't be read/);
  }
});

test("pagination and refresh preserve older messages and deduplicate by saved ID", () => {
  const api = coachAPI();
  const updated = { ...message(4), message: "Saved reply", sender: "assistant" };
  assert.deepEqual(api.mergeMessages([message(3), message(4)], [message(1), updated]),
    [message(1), message(3), updated]);
});

test("sending trims the request and accepts the backend's complete string reply", async () => {
  const api = coachAPI(async (route, method, data) => {
    assert.equal(route, "/chat");
    assert.equal(method, "POST");
    assert.deepEqual(data, {
      message: "Help with my training",
      utc_offset_minutes: -new Date().getTimezoneOffset(),
    });
    return { Chatbot: "Your next workout is…" };
  });
  assert.equal(await api.sendChatMessage("  Help with my training\n"), "Your next workout is…");
});

test("invalid input is rejected before it can consume the backend's hourly quota", async () => {
  let calls = 0;
  const api = coachAPI(async () => { calls += 1; });
  await assert.rejects(api.sendChatMessage("\u200b"), /Enter a message/);
  await assert.rejects(api.sendChatMessage("x".repeat(2001)), /Enter a message/);
  assert.equal(calls, 0);
});

test("each send reads the device's current UTC offset, including fractional zones", async () => {
  let deviceOffset = -180;
  class DeviceDate extends Date {
    getTimezoneOffset() { return deviceOffset; }
  }
  const sent = [];
  const api = loadTS("../pkg/api/coach.ts", {
    API: async (_route, _method, data) => {
      sent.push(data.utc_offset_minutes);
      return { Chatbot: "Today's plan" };
    },
  }, DeviceDate);
  await api.sendChatMessage("Today's workout?");
  deviceOffset = 420;
  await api.sendChatMessage("Today's workout?");
  deviceOffset = -345;
  await api.sendChatMessage("Today's workout?");
  assert.deepEqual(sent, [180, -420, 345]);
});

test("failed sends are propagated without automatically resubmitting saved messages", async () => {
  let calls = 0;
  const failure = Object.assign(new Error("Saved but no reply"), { status: 504 });
  const api = coachAPI(async () => { calls += 1; throw failure; });
  await assert.rejects(api.sendChatMessage("Help"), (error) => error === failure);
  assert.equal(calls, 1);
});

test("missing replies are treated as uncertain delivery instead of an empty answer", async () => {
  for (const response of [null, { Chatbot: " " }, { Chatbot: [] }])
    await assert.rejects(coachAPI(async () => response).sendChatMessage("Help"), /unexpected reply/);
});

test("saved Markdown replies display headings, paragraphs and lists without block markers", () => {
  const { replyBlocks } = loadTS("../pkg/global/coach.ts");
  assert.deepEqual(replyBlocks(
    "## Today's training\r\n\r\nStart gently.\r\nKeep a steady pace.\r\n\r\n### Strength ###\r\n- **Squats:** 3 × 10\r\n* Rest 60 seconds\r\n1. Warm up\r\n2) Cool down",
  ), [
    { type: "heading", text: "Today's training", level: 2 },
    { type: "paragraph", text: "Start gently.\nKeep a steady pace." },
    { type: "heading", text: "Strength", level: 3 },
    { type: "list", text: "**Squats:** 3 × 10", marker: "•" },
    { type: "list", text: "Rest 60 seconds", marker: "•" },
    { type: "list", text: "Warm up", marker: "1." },
    { type: "list", text: "Cool down", marker: "2." },
  ]);
});

test("reply formatting preserves ordinary hashes, numbers, Unicode and plain text", () => {
  const { replyBlocks } = loadTS("../pkg/global/coach.ts");
  assert.deepEqual(replyBlocks("هدفك #1\n2.5 kg\n#fitness\nKeep **good form**."), [
    { type: "paragraph", text: "هدفك #1\n2.5 kg\n#fitness\nKeep **good form**." },
  ]);
  assert.deepEqual(replyBlocks("## Goal #1"), [
    { type: "heading", text: "Goal #1", level: 2 },
  ]);
  assert.deepEqual(replyBlocks("\n \r\n"), []);
});
