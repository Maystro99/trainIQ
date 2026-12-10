// Date helpers, demo state and values derived from it.

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

// Dates follow UTC, like the app.
function daysAgo(count) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - count);
  return date.toISOString().slice(0, 10);
}

const todayIndex = () => (new Date().getUTCDay() + 6) % 7;
const weekDates = () => DAY_NAMES.map((_, i) => daysAgo(todayIndex() - i));
const round2 = (value) => Math.round(value * 100) / 100;

const emptySignup = () => ({
  step: "register",
  username: "",
  email: "",
  password: "",
  code: "",
  sentAt: 0,
  attempts: 0,
  note: null,
});

function createState() {
  return {
    profile: { ...SAMPLE_PROFILE },
    weights: SAMPLE_WEIGHTS.map(([ago, kg]) => ({ date: daysAgo(ago), kg })),
    workouts: SAMPLE_WORKOUTS.map(([ago, focus, minutes]) => ({
      date: daysAgo(ago),
      focus,
      minutes,
    })),
    sets: [],
    messages: {},

    signup: emptySignup(),
    builder: { step: 0, values: { ...SAMPLE_PROFILE }, error: "", done: false },
    plan: { day: todayIndex(), exercise: null },
    library: { muscle: "Chest", place: "", exercise: null },
    range: 30,
    chat: { messages: [], thinking: false },
  };
}

const state = createState();

const latestWeight = () => state.weights.at(-1)?.kg ?? state.profile.weight;

function goalProgress() {
  const { weight: start, target_weight: target } = state.profile;
  const current = latestWeight();
  const distance = target - start;

  if (distance === 0) {
    return {
      percent: current === target ? 100 : 0,
      remaining: round2(Math.abs(current - target)),
    };
  }
  const percent = ((current - start) / distance) * 100;
  const remaining = (target - current) * Math.sign(distance);
  return {
    percent: Math.round(Math.max(0, Math.min(100, percent))),
    remaining: round2(Math.max(0, remaining)),
  };
}

// ---------- sign-up rules, same as the backend validators ----------
function passwordRules(password) {
  const bytes = new TextEncoder().encode(password).length;
  return [
    [bytes >= 8 && bytes <= 72, "8–72 characters"],
    [/\p{Lu}/u.test(password), "An uppercase letter"],
    [/\p{Ll}/u.test(password), "A lowercase letter"],
    [/\p{Nd}/u.test(password), "A number"],
    [/[\p{P}\p{S}]/u.test(password), "A symbol"],
  ];
}

const newCode = () =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(
    6,
    "0",
  );

// ---------- scripted coach ----------
function coachReply(question) {
  const text = question.toLowerCase();
  const { profile } = state;
  const focus = weekSchedule(profile)[todayIndex()];

  if (/chest pain|faint|breathless|can't breathe/.test(text)) {
    return "Stop exercising now and contact your local emergency services.";
  }
  if (/medicine|drug|steroid|painkiller|diagnos|injur|dose/.test(text)) {
    return "I can't help with medical questions. Please ask a qualified clinician.";
  }
  if (/protein|calorie|nutrition|eat|food|carb|diet/.test(text)) {
    const { calories, protein, carbs, fat } = nutritionFor(profile);
    return `Your daily target is ${calories.toLocaleString()} kcal:\n• ${protein} g protein\n• ${carbs} g carbs\n• ${fat} g fats`;
  }
  if (/progress|weight|goal/.test(text)) {
    const { percent, remaining } = goalProgress();
    return `Your latest weight is ${latestWeight()} kg. You're ${percent}% of the way, with ${remaining} kg to go.`;
  }
  if (/recover|rest|sleep|sore/.test(text)) {
    return "Aim for 7–9 hours of sleep, stay hydrated and keep rest days easy.";
  }
  if (/train|workout|exercise|today|gym/.test(text)) {
    if (focus === "rest") return "Today is a rest day. Recover well.";
    const list = exercisesFor(focus, profile)
      .map((e) => `• ${e.name}`)
      .join("\n");
    return `Today is your ${focus.replace("_", " ")} session:\n${list}`;
  }
  return "I'm KITO, TrainIQ's fitness coach, so I can't help with that. Ask me about training, nutrition or recovery.";
}
