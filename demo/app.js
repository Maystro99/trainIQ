/* TrainIQ demo: no server. Plan math and rules are ported from the Go backend. */

// ---------- helpers ----------
const esc = (v) =>
  String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const readable = (v) =>
  v.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return iso(d);
};
const shortDate = (s) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const todayIndex = () => (new Date().getUTCDay() + 6) % 7;
const weekDates = () => DAY_NAMES.map((_, i) => daysAgo(todayIndex() - i));
const round1 = (n) => Math.round(n * 100) / 100;
const options = (list, value) =>
  list
    .map(
      ([v, label]) =>
        `<option value="${v}" ${v === value ? "selected" : ""}>${label}</option>`,
    )
    .join("");

// ---------- plan generation (same rules as backend/pkg/helpers) ----------
const ACTIVITY = {
  sedentary: [1.2, [0]],
  light: [1.375, [1, 2]],
  moderate: [1.55, [3, 4, 5]],
  heavy: [1.725, [6, 7]],
  athlete: [1.9, [7]],
};
function nutrition(p) {
  const lbm = p.weight * (1 - p.body_fat / 100);
  const bmr =
    p.body_fat === 0
      ? 10 * p.weight +
        6.25 * p.height -
        5 * p.age +
        (p.gender === "female" ? -161 : 5)
      : 370 + 21.6 * lbm;
  const calories =
    Math.trunc(bmr * ACTIVITY[p.activity_level][0]) +
    (p.goal === "weight_loss" ? -400 : 400);
  const protein = Math.round(2 * lbm),
    fat = Math.round(0.88 * lbm);
  const rest = calories - protein * 4 - fat * 9;
  return {
    calories,
    protein,
    fat,
    carbs: Math.trunc(Math.max(rest, 0) / 4),
    valid: rest >= 0,
  };
}
const SPLITS = {
  cardio: ["cardio"],
  full_body: ["full_body"],
  upper_lower: ["upper", "lower"],
  upper_lower_ppl: ["upper", "lower", "push", "pull", "legs"],
  push_pull_legs: ["push", "pull", "legs"],
  bro_split: [
    "chest",
    "back",
    "shoulders",
    "legs",
    "biceps",
    "triceps",
    "core",
  ],
};
const splitFor = (d) =>
  [
    "cardio",
    "full_body",
    "full_body",
    "full_body",
    "upper_lower",
    "upper_lower_ppl",
    "push_pull_legs",
    "bro_split",
  ][d];
const GROUPS = {
  full_body: [
    "Quadriceps",
    "Hamstrings",
    "Chest",
    "Back and Lats",
    "Shoulders",
    "Core",
  ],
  upper: ["Chest", "Back and Lats", "Shoulders", "Biceps", "Triceps"],
  lower: ["Quadriceps", "Hamstrings", "Glutes", "Calves", "Core"],
  legs: ["Quadriceps", "Hamstrings", "Glutes", "Calves", "Core"],
  push: ["Chest", "Chest", "Shoulders", "Triceps"],
  pull: ["Back and Lats", "Back and Lats", "Biceps", "Forearms"],
  chest: ["Chest", "Chest", "Chest"],
  back: ["Back and Lats", "Back and Lats", "Back and Lats"],
  shoulders: ["Shoulders", "Shoulders", "Shoulders"],
  biceps: ["Biceps", "Biceps", "Biceps"],
  triceps: ["Triceps", "Triceps", "Triceps"],
  core: ["Core", "Core", "Core"],
};
function schedule(p) {
  const days = p.training_days,
    cycle = SPLITS[splitFor(days)];
  const week = Array(7).fill("rest");
  for (let s = 0; s < days; s++)
    week[Math.floor((s * 7) / days)] = cycle[s % cycle.length];
  return week;
}
function exercisesFor(focus, p) {
  if (!GROUPS[focus]) return [];
  const used = {};
  const rows = GROUPS[focus].map((group) => {
    const pool = CATALOG.filter(
      (e) => e.muscle === group && e.type === p.place,
    );
    used[group] = used[group] || 0;
    return {
      ...pool[used[group]++ % pool.length],
      rx: "3 sets · 8-12 reps · 90s rest",
    };
  });
  const cardio = CATALOG.find(
    (e) => e.muscle === "Cardio" && e.type === p.place,
  );
  if (cardio)
    rows.push({
      ...cardio,
      rx: p.goal === "weight_loss" ? "30-45 min" : "20-30 min",
    });
  return rows;
}

// ---------- state ----------
function seed() {
  const profile = {
    age: 25,
    gender: "male",
    height: 175,
    weight: 80,
    body_fat: 20,
    target_weight: 72,
    goal: "weight_loss",
    activity_level: "moderate",
    training_days: 4,
    place: "gym",
  };
  const weights = [
    [55, 80],
    [46, 79.4],
    [37, 78.8],
    [29, 78.9],
    [21, 78.1],
    [14, 77.6],
    [8, 77.4],
    [3, 76.9],
  ].map(([ago, kg]) => ({ date: daysAgo(ago), kg }));
  const workouts = [
    [20, "upper", 52],
    [17, "lower", 48],
    [13, "upper", 55],
    [10, "lower", 45],
    [6, "upper", 50],
    [3, "lower", 47],
  ].map(([ago, focus, minutes]) => ({ date: daysAgo(ago), focus, minutes }));
  return {
    profile,
    weights,
    workouts,
    message: {},
    auth: {
      step: "register",
      username: "",
      email: "",
      password: "",
      code: "",
      sentAt: 0,
      attempts: 0,
      note: null,
    },
    form: { step: 0, values: { ...profile }, error: "", done: false },
    planDay: todayIndex(),
    open: null,
    sets: [],
    lib: { muscle: "Chest", place: "", query: "", selected: null },
    range: 30,
    chat: [],
    thinking: false,
  };
}
let S = seed();
const latestWeight = () =>
  S.weights.length ? S.weights[S.weights.length - 1].kg : S.profile.weight;
function goalProgress() {
  const { weight: start, target_weight: target } = S.profile;
  const distance = target - start,
    current = latestWeight();
  const percent =
    distance === 0
      ? current === target
        ? 100
        : 0
      : ((current - start) / distance) * 100;
  return {
    percent: Math.round(Math.max(0, Math.min(100, percent))),
    remaining: round1(
      distance === 0
        ? Math.abs(current - target)
        : Math.max(0, (target - current) * Math.sign(distance)),
    ),
  };
}
function weekStrip(selected) {
  return `<div class="week">${weekDates()
    .map((date, i) => {
      const done = S.workouts.some((w) => w.date === date);
      const today = i === todayIndex();
      const cls = `day ${today ? "today" : ""} ${done ? "done" : ""} ${selected === i ? "on" : ""}`;
      const body = `<span>${"MTWTFSS"[i]}</span><b>${done ? "✓" : +date.slice(8)}</b>`;
      return selected === undefined
        ? `<div class="${cls}">${body}</div>`
        : `<button class="${cls}" data-act="day" data-arg="${i}" aria-label="${DAY_NAMES[i]}">${body}</button>`;
    })
    .join("")}</div>`;
}
const weightForm = (id) => `
  <form class="card" data-form="weight" data-id="${id}">
    <label class="field">Today's weight (kg)<input name="kg" type="number" min="20" max="400" step="0.01" required value="${latestWeight()}"></label>
    <button class="btn">Log weight</button>
    ${S.message[id] ? `<div class="note ok" role="status">${S.message[id]}</div>` : ""}
  </form>`;
const exerciseGuide = (e) => `
  <button class="link" data-act="closeGuide">‹ Back</button>
  <h4>${esc(e.name)}</h4>
  <div class="chips"><span class="chip">${e.muscle}</span><span class="chip">${e.difficulty}</span><span class="chip">${readable(e.type)}</span></div>
  <div class="card"><h5>Equipment</h5><p>${esc(e.equipment)}</p><h5>Technique</h5>
    <p>Perform the ${esc(e.name)} with a controlled range of motion. Keep your core braced, avoid momentum, and stop if you feel joint pain.</p></div>
  ${e.video ? `<a class="btn" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${e.video}">▶ Watch the demo</a>` : ""}`;

// ---------- screens ----------
const screens = {
  signup() {
    const a = S.auth;
    const note = a.note
      ? `<div class="note ${a.note[0]}" role="status">${a.note[1]}</div>`
      : "";
    if (a.step === "register")
      return `
      <div class="row" style="justify-content:flex-start"><span class="mark"></span><b>TrainIQ</b></div>
      <h4>Create your account</h4>
      <form class="card" data-form="register">
        <label class="field">Username<input name="username" autocomplete="off" value="${esc(a.username)}" placeholder="letters only"></label>
        <label class="field">Email<input name="email" type="email" autocomplete="off" value="${esc(a.email)}" placeholder="you@example.com"></label>
        <label class="field">Password<input name="password" type="password" autocomplete="new-password" value="${esc(a.password)}" data-input="password"></label>
        <div class="track"><i id="meter" style="width:${passwordRules(a.password).filter((r) => r[0]).length * 20}%"></i></div>
        <ul class="rules" id="rules">${rulesHTML(a.password)}</ul>
        <button class="btn">Send verification code</button>
        ${note}
      </form>
      <p class="muted">This is a demo. Don't type a real password.</p>`;
    if (a.step === "verify")
      return `
      <h4>Check your email</h4>
      <p>We sent a 6-digit code to <b>${esc(a.email)}</b>.</p>
      <div class="note">📩 Demo inbox: your code is <b>${a.code}</b></div>
      <form class="card" data-form="verify">
        <label class="field">Verification code<input name="code" inputmode="numeric" maxlength="6" autocomplete="off"></label>
        <button class="btn">Verify</button>
        <button type="button" class="btn soft" data-act="resend">Resend code</button>
        ${note}
      </form>`;
    return `
      <h4>Account verified ✓</h4>
      <div class="note ok">Welcome, <b>${esc(a.username)}</b>. In the app you now sign in and build your profile.</div>
      <a class="btn" href="#profile">Build my profile</a>
      <button class="btn soft" data-act="restartAuth">Start again</button>`;
  },

  profile() {
    const f = S.form,
      v = f.values;
    if (f.done) {
      const n = nutrition(S.profile);
      return `<h4>Your plan is ready 🎉</h4>
        <div class="blue"><span class="eyebrow">DAILY TARGET</span><span class="big-num">${n.calories.toLocaleString()} kcal</span>
          <p>${n.protein} g protein · ${n.carbs} g carbs · ${n.fat} g fats</p></div>
        <div class="card"><h5>${readable(splitFor(S.profile.training_days))} split</h5>
          ${schedule(S.profile)
            .map(
              (x, i) =>
                `<div class="row"><span>${DAY_NAMES[i]}</span><b>${x === "rest" ? "Rest" : readable(x)}</b></div>`,
            )
            .join("")}</div>
        <p class="muted">The other phones on this page now use this profile.</p>
        <button class="btn soft" data-act="editProfile">Change my answers</button>`;
    }
    const num = (name, label) =>
      `<label class="field">${label}<input type="number" step="any" data-field="${name}" value="${v[name]}"></label>`;
    const sel = (name, label, list) =>
      `<label class="field">${label}<select data-field="${name}">${options(list, String(v[name]))}</select></label>`;
    const pages = [
      [
        "About you",
        num("age", "Age (years)") +
          sel("gender", "Gender", [
            ["male", "Male"],
            ["female", "Female"],
          ]),
      ],
      [
        "Your measurements",
        num("height", "Height (cm)") +
          num("weight", "Current weight (kg)") +
          num("body_fat", "Body fat (%)"),
      ],
      [
        "Your goal",
        sel("goal", "Fitness goal", [
          ["weight_loss", "Lose weight"],
          ["weight_gain", "Gain weight"],
        ]) + num("target_weight", "Target weight (kg)"),
      ],
      [
        "Your training",
        sel("place", "Training location", [
          ["gym", "Gym"],
          ["home", "Home"],
        ]) +
          sel(
            "activity_level",
            "Activity level",
            Object.keys(ACTIVITY).map((k) => [k, readable(k)]),
          ) +
          sel(
            "training_days",
            "Training days per week",
            ACTIVITY[v.activity_level][1].map((d) => [String(d), `${d} days`]),
          ),
      ],
    ];
    return `<span class="eyebrow link">BUILD YOUR PROFILE</span>
      <span class="muted">Step ${f.step + 1} of 4</span>
      <div class="steps">${pages.map((_, i) => `<i class="${i <= f.step ? "on" : ""}"></i>`).join("")}</div>
      <h4>${pages[f.step][0]}</h4>
      <div class="card">${pages[f.step][1]}</div>
      ${f.error ? `<div class="note bad" role="alert">${f.error}</div>` : ""}
      <button class="btn" data-act="nextStep">${f.step === 3 ? "Create profile" : "Next"}</button>
      ${f.step ? `<button class="btn soft" data-act="prevStep">Back</button>` : ""}`;
  },

  home() {
    const p = S.profile,
      n = nutrition(p),
      g = goalProgress(),
      focus = schedule(p)[todayIndex()];
    const dates = weekDates(),
      done = S.workouts.filter((w) => dates.includes(w.date)).length;
    const doneToday = S.workouts.some((w) => w.date === daysAgo(0));
    return `<div class="row"><div class="row"><span class="mark"></span><div><b>TrainIQ</b><div class="muted">${shortDate(daysAgo(0))}</div></div></div></div>
      <div class="blue"><span class="eyebrow">TODAY · ${DAY_NAMES[todayIndex()].toUpperCase()}</span>
        <h4>${focus === "rest" ? "Rest & recharge" : readable(focus)}</h4>
        <p>${focus === "rest" ? "Recovery is part of your progress." : doneToday ? "Completed today. Great work!" : `${readable(p.place)} training. Your next step.`}</p>
        ${focus === "rest" ? "" : `<a class="btn white" href="#plan">View workout</a>`}</div>
      <div class="card"><div class="row"><h5>This week</h5><span class="muted">${done} of ${p.training_days} sessions</span></div>${weekStrip()}</div>
      <div class="card"><h5>Daily nutrition</h5><span class="big-num">${n.calories.toLocaleString()} <small class="muted">kcal / day</small></span>
        <div class="grid3">${[
          ["Protein", n.protein],
          ["Carbs", n.carbs],
          ["Fats", n.fat],
        ]
          .map(
            ([l, x]) =>
              `<div class="tile"><span class="muted">${l}</span><b>${x} g</b></div>`,
          )
          .join("")}</div></div>
      <div class="card"><div class="row"><h5>Goal progress</h5><b class="link">${g.percent}%</b></div>
        <div class="track"><i style="width:${g.percent}%"></i></div>
        <span class="muted">${g.remaining} kg to your target of ${p.target_weight} kg</span></div>
      ${weightForm("home")}`;
  },

  plan() {
    if (S.open) {
      const e = S.open;
      const mine = S.sets.filter((s) => s.id === e.id);
      return (
        exerciseGuide(e) +
        (e.muscle === "Cardio"
          ? ""
          : `
        <form class="card" data-form="set">
          <h5>Log a set</h5>
          ${mine.map((s) => `<div class="row"><span>Set ${s.set} · ${s.reps} reps</span><b>${s.kg ? s.kg + " kg" : "Bodyweight"}</b></div>`).join("")}
          <div class="grid3">
            <label class="field">Set<input name="set" type="number" min="1" step="1" required value="${mine.length + 1}"></label>
            <label class="field">Reps<input name="reps" type="number" min="1" step="1" required value="10"></label>
            <label class="field">Kg<input name="kg" type="number" min="0" step="0.01" required value="20"></label>
          </div>
          <button class="btn">Save exercise set</button>
          ${S.message.set ? `<div class="note ${S.message.set[0]}" role="status">${S.message.set[1]}</div>` : ""}
        </form>`)
      );
    }
    const p = S.profile,
      week = schedule(p),
      focus = week[S.planDay];
    const dayDone = S.workouts.some((w) => w.date === weekDates()[S.planDay]);
    return `<h4>Your plan</h4>
      <div class="blue"><h5>${readable(splitFor(p.training_days))}</h5><p>${p.training_days} training days · ${7 - p.training_days} rest days · ${readable(p.place)}</p></div>
      ${weekStrip(S.planDay)}
      <div class="row"><h5>${DAY_NAMES[S.planDay]}: ${focus === "rest" ? "Rest" : readable(focus)}</h5>${dayDone ? `<span class="note ok">Completed</span>` : ""}</div>
      ${focus === "rest" ? `<div class="note">No workout is scheduled. Give yourself time to recover.</div>` : ""}
      ${exercisesFor(focus, p)
        .map(
          (e) =>
            `<button class="item" data-act="open" data-arg="${e.id}"><span><b>${esc(e.name)}</b><span class="muted">${e.rx}</span></span><span class="link">›</span></button>`,
        )
        .join("")}
      ${focus !== "rest" && S.planDay === todayIndex() && !dayDone ? `<button class="btn" data-act="complete">Mark workout complete</button>` : ""}
      ${focus !== "rest" && S.planDay !== todayIndex() ? `<p class="muted">Select today to complete a workout.</p>` : ""}`;
  },

  library() {
    const l = S.lib;
    if (l.selected) return exerciseGuide(l.selected);
    const muscles = [...new Set(CATALOG.map((e) => e.muscle))];
    return `<h4>Exercise library</h4>
      <input class="search" data-input="search" placeholder="Search ${l.muscle.toLowerCase()} exercises" aria-label="Search exercises" value="${esc(l.query)}">
      <div class="chips">${[
        ["", "All"],
        ["gym", "Gym"],
        ["home", "Home"],
      ]
        .map(
          ([v, t]) =>
            `<button class="chip ${l.place === v ? "on" : ""}" data-act="place" data-arg="${v}">${t}</button>`,
        )
        .join("")}</div>
      <div class="chips" data-keep="muscles">${muscles.map((m) => `<button class="chip ${l.muscle === m ? "on" : ""}" data-act="muscle" data-arg="${m}">${m}</button>`).join("")}</div>
      <div id="results" style="display:grid;gap:10px">${libraryResults()}</div>`;
  },

  progress() {
    const p = S.profile,
      g = goalProgress(),
      since = daysAgo(S.range - 1);
    const weights = S.weights.filter((w) => w.date >= since);
    const workouts = S.workouts.filter((w) => w.date >= since);
    return `<h4>Your progress</h4>
      <div class="chips">${[7, 30, 90].map((d) => `<button class="chip ${S.range === d ? "on" : ""}" data-act="range" data-arg="${d}">${d} days</button>`).join("")}</div>
      <div class="blue"><span class="big-num">${latestWeight()} kg</span>
        <div class="row"><b>${g.percent}% of your goal</b><span>${g.remaining} kg to go</span></div>
        <div class="track"><i style="width:${g.percent}%"></i></div>
        <div class="row muted"><span>Start ${p.weight} kg</span><span>Target ${p.target_weight} kg</span></div></div>
      <div class="card"><h5>Weight trend</h5>${chart(weights, p.target_weight)}</div>
      <div class="grid3" style="grid-template-columns:1fr 1fr">
        <div class="card"><span class="big-num">${workouts.length}</span><span class="muted">workouts</span></div>
        <div class="card"><span class="big-num">${workouts.reduce((s, w) => s + w.minutes, 0)}</span><span class="muted">training minutes</span></div></div>
      ${weightForm("progress")}
      <h5>Check-ins</h5>
      ${
        weights
          .slice()
          .reverse()
          .slice(0, 5)
          .map(
            (w) =>
              `<div class="item"><span>${shortDate(w.date)}</span><b>${w.kg} kg</b></div>`,
          )
          .join("") || `<p class="muted">Nothing in this period.</p>`
      }`;
  },

  kito() {
    const starters = [
      "What should I train today?",
      "How much protein do I need?",
      "How am I progressing?",
      "How should I recover?",
    ];
    return `<div class="scroll" data-keep="thread">
        <h4>KITO</h4><span class="muted">Your AI fitness coach · demo replies are scripted</span>
        ${
          S.chat.length
            ? ""
            : `<div class="blue"><span class="eyebrow">GUIDANCE BUILT AROUND YOU</span><h5>Your goals. Your pace.</h5></div>
          ${starters.map((q) => `<button class="item" data-act="ask" data-arg="${q}"><b>${q}</b></button>`).join("")}`
        }
        <div class="thread" aria-live="polite">${S.chat.map((m) => `<div class="msg ${m.me ? "me" : ""}">${esc(m.text)}</div>`).join("")}
          ${S.thinking ? `<span class="muted">KITO is thinking…</span>` : ""}</div>
      </div>
      <form class="composer" data-form="chat"><input name="text" maxlength="2000" autocomplete="off" placeholder="Ask KITO anything…" aria-label="Message KITO"><button aria-label="Send" ${S.thinking ? "disabled" : ""}>↑</button></form>`;
  },
};

function libraryResults() {
  const l = S.lib,
    q = l.query.trim().toLowerCase();
  const list = CATALOG.filter(
    (e) =>
      e.muscle === l.muscle &&
      e.name.toLowerCase().includes(q) &&
      (!l.place || e.type === l.place),
  );
  return (
    `<span class="muted">${list.length} exercises</span>` +
    list
      .map(
        (e) =>
          `<button class="item" data-act="select" data-arg="${e.id}"><span><b>${esc(e.name)}</b><span class="muted">${e.difficulty} · ${readable(e.type)}</span></span><span class="link">›</span></button>`,
      )
      .join("")
  );
}

function chart(points, target) {
  if (points.length < 2)
    return `<p class="muted">Log at least two check-ins to see a trend.</p>`;
  const W = 290,
    H = 120,
    values = points.map((p) => p.kg).concat(target);
  const lo = Math.min(...values) - 0.5,
    hi = Math.max(...values) + 0.5;
  const t = (d) => Date.parse(d),
    first = t(points[0].date),
    span = t(points[points.length - 1].date) - first || 1;
  const x = (p) => 6 + ((t(p.date) - first) / span) * (W - 12);
  const y = (kg) => 6 + ((hi - kg) / (hi - lo)) * (H - 12);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight from ${points[0].kg} to ${points[points.length - 1].kg} kg">
    <line x1="0" x2="${W}" y1="${y(target)}" y2="${y(target)}" stroke="#166534" stroke-dasharray="5 5"/>
    <polyline fill="none" stroke="#2563eb" stroke-width="3" stroke-linejoin="round" points="${points.map((p) => `${x(p)},${y(p.kg)}`).join(" ")}"/>
    ${points.map((p) => `<circle cx="${x(p)}" cy="${y(p.kg)}" r="4" fill="#2563eb"><title>${shortDate(p.date)}: ${p.kg} kg</title></circle>`).join("")}
  </svg><div class="row muted"><span>${shortDate(points[0].date)}</span><span style="color:var(--success)">- - target</span><span>${shortDate(points[points.length - 1].date)}</span></div>`;
}

// ---------- sign-up rules (same as the backend validators) ----------
const passwordRules = (pw) => [
  [
    new TextEncoder().encode(pw).length >= 8 &&
      new TextEncoder().encode(pw).length <= 72,
    "8–72 characters",
  ],
  [/\p{Lu}/u.test(pw), "An uppercase letter"],
  [/\p{Ll}/u.test(pw), "A lowercase letter"],
  [/\p{Nd}/u.test(pw), "A number"],
  [/[\p{P}\p{S}]/u.test(pw), "A symbol"],
];
const rulesHTML = (pw) =>
  passwordRules(pw)
    .map(
      ([ok, t]) => `<li class="${ok ? "ok" : ""}">${ok ? "✓" : "○"} ${t}</li>`,
    )
    .join("");
const newCode = () =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(
    6,
    "0",
  );

// ---------- scripted coach ----------
function coachReply(text) {
  const q = text.toLowerCase(),
    p = S.profile,
    n = nutrition(p),
    g = goalProgress(),
    focus = schedule(p)[todayIndex()];
  if (/chest pain|faint|breathless|can't breathe/.test(q))
    return "Stop exercising now and contact your local emergency services.";
  if (/medicine|drug|steroid|painkiller|diagnos|injur|dose/.test(q))
    return "I can't help with medical questions. Please ask a doctor or qualified clinician. Avoid training through sharp or joint pain.";
  if (/protein|calorie|nutrition|eat|food|carb|fat|diet/.test(q))
    return `Your daily target is ${n.calories.toLocaleString()} kcal:\n• ${n.protein} g protein\n• ${n.carbs} g carbs\n• ${n.fat} g fats\n\nSpread the protein over 3–5 meals to make it easier to reach.`;
  if (/progress|weight|goal/.test(q))
    return `Your latest weight is ${latestWeight()} kg. You're ${g.percent}% of the way to ${p.target_weight} kg, with ${g.remaining} kg to go.`;
  if (/recover|rest|sleep|sore/.test(q))
    return "Aim for 7–9 hours of sleep, stay hydrated, and keep rest days easy. A light walk is fine if you feel good.";
  if (/train|workout|exercise|today|gym/.test(q))
    return focus === "rest"
      ? "Today is a rest day. Recover well; a gentle walk is optional."
      : `Today is your ${readable(focus)} session:\n${exercisesFor(focus, p)
          .map((e) => `• ${e.name}: ${e.rx}`)
          .join("\n")}`;
  if (/^\s*(hi|hello|hey)\b|your name|who are you/.test(q))
    return "I'm KITO, your TrainIQ fitness coach. Ask me about training, nutrition or recovery.";
  return "I'm KITO, TrainIQ's fitness and health coach, so I can't help with that. I'm happy to help with your training, nutrition or recovery.";
}
function ask(text) {
  if (S.thinking || !text.trim()) return;
  S.chat.push({ me: true, text: text.trim() });
  S.thinking = true;
  render("kito", true);
  const session = S;
  setTimeout(() => {
    if (session !== S) return; // the demo was reset
    S.chat.push({ me: false, text: coachReply(text) });
    S.thinking = false;
    render("kito", true);
  }, 800);
}

// ---------- feature copy ----------
const FEATURES = [
  {
    id: "signup",
    nav: "Sign up",
    title: "Secure sign up with email code",
    tab: null,
    text: "Create an account, then confirm your email with a 6-digit code before anything is saved.",
    try: "Pick a letters-only username and a strong password, then enter the code from the demo inbox.",
    how: [
      "The Go API hashes the password with bcrypt and keeps the registration in memory until verified.",
      "The code is random, stored only as a hash, expires after 90 seconds and locks after 5 wrong tries. Resend waits 30 seconds.",
      "Login sets an HttpOnly session cookie that lasts 24 hours; the database stores only a SHA-256 digest of the token.",
    ],
  },
  {
    id: "profile",
    nav: "Plan builder",
    title: "A plan built from your profile",
    tab: null,
    text: "Four short steps turn your body, goal and schedule into daily macros and a weekly workout split.",
    try: "Change your goal or training days and create the profile. The other phones update.",
    how: [
      "BMR uses lean body mass (370 + 21.6 × LBM), or the height and age formula when body fat is 0.",
      "BMR × activity level gives TDEE, then −400 kcal to lose or +400 to gain. Protein is 2 g and fat 0.88 g per kg of lean mass; carbs fill the rest.",
      "The split follows your training days and is spread across the week. Profile, plans, days and exercises are saved in one database transaction.",
    ],
  },
  {
    id: "home",
    nav: "Home",
    title: "Your day at a glance",
    tab: "Home",
    text: "Today's session, your week, your macro targets and how close you are to your goal.",
    try: "Log a new weight and watch goal progress move.",
    how: [
      "Built with React Native and Expo, so one codebase runs on Android, iOS and web.",
      "The screen loads plan, schedule and logs in parallel with Promise.allSettled, so one failure doesn't blank the dashboard.",
      "Dates follow UTC on both server and app, so a log lands on the same day everywhere.",
    ],
  },
  {
    id: "plan",
    nav: "Workouts",
    title: "Weekly plan and set logging",
    tab: "Plan",
    text: "See every day of your split, open an exercise, and record sets, reps and weight.",
    try: "Open an exercise, save a set, then try saving the same set number with different reps.",
    how: [
      "Each focus area maps to muscle-group slots; exercises are picked for gym or home, plus a cardio block sized by your goal.",
      "Strength work is prescribed as 3 sets of 8–12 reps with 90 seconds rest.",
      "Saving an identical set twice is harmless; changing an already saved set is rejected, so history is never overwritten.",
    ],
  },
  {
    id: "library",
    nav: "Library",
    title: "Exercise library",
    tab: "Plan",
    text: `${CATALOG.length} gym and home exercises, organised by muscle group, with technique notes and video demos.`,
    try: "Switch between Gym and Home, pick a muscle group, search inside it, then open a demo.",
    how: [
      "The catalog is defined in Go and seeded into MySQL at startup, with YouTube links embedded from a TSV file.",
      "The app pages through it with an ID cursor instead of loading everything at once.",
      "Loaded exercises are cached for 5 minutes to avoid repeat requests.",
    ],
  },
  {
    id: "progress",
    nav: "Progress",
    title: "Progress you can see",
    tab: "Progress",
    text: "A weight trend against your target, workout count and training minutes over 7, 30 or 90 days.",
    try: "Change the date range, then log a check-in.",
    how: [
      "Weight and workout logs are fetched in pages, newest first, only as far back as the chosen range.",
      "Goal progress compares your starting weight, latest check-in and target, for losing or gaining.",
      "The chart shows the latest check-in of each day.",
    ],
  },
  {
    id: "kito",
    nav: "KITO",
    title: "KITO, your AI coach",
    tab: "KITO",
    text: "Ask about your training, food or progress and get answers based on your own plan and logs.",
    try: "Ask a suggested question, then something off-topic to see it decline. (This demo uses scripted replies.)",
    how: [
      "The backend sends a read-only snapshot of your profile, plans and logs, plus up to 20 earlier messages, to an OpenAI model (gpt-5.4-mini).",
      "A system prompt keeps KITO on fitness and health and refuses medical advice; it was checked with test and evaluation scenarios.",
      "Limited to 30 messages an hour per user, and the AI cannot change your data.",
    ],
  },
];
const TAB_TARGETS = {
  Home: "home",
  Plan: "plan",
  Progress: "progress",
  KITO: "kito",
  Profile: "profile",
};

// ---------- build page ----------
document.getElementById("features").innerHTML = FEATURES.map(
  (f, i) => `
  <section class="feature" id="${f.id}">
    <div class="stage"><div class="iphone"><div class="screen">
      <div class="island"></div>
      <div class="status"><span>9:41</span><span aria-hidden="true">▮▮▮ ▰</span></div>
      <div class="app" id="app-${f.id}"></div>
      ${
        f.tab
          ? `<nav class="tabs">${Object.entries(TAB_TARGETS)
              .map(
                ([t, to]) =>
                  `<a href="#${to}" class="${t === f.tab ? "on" : ""}">${t}</a>`,
              )
              .join("")}</nav>`
          : ""
      }
    </div></div></div>
    <div class="about">
      <span class="num">FEATURE ${i + 1} OF ${FEATURES.length}</span>
      <h2>${f.title}</h2>
      <p>${f.text}</p>
      <div class="try"><b>Try it:</b> ${f.try}</div>
      <div class="how"><h3>How I built it</h3><ul>${f.how.map((h) => `<li>${h}</li>`).join("")}</ul></div>
    </div>
  </section>`,
).join("");
document.getElementById("dots").innerHTML = FEATURES.map(
  (f) => `<a href="#${f.id}">${f.nav}</a>`,
).join("");

// Redraw one phone, keeping its scroll position unless the view changed.
function render(id, toEnd = false, toTop = false) {
  const app = document.getElementById("app-" + id);
  const spots = () => [
    app.querySelector(".scroll"),
    ...app.querySelectorAll("[data-keep]"),
  ];
  const before = spots().map((el) => el && [el.scrollTop, el.scrollLeft]);
  app.innerHTML =
    id === "kito"
      ? screens.kito()
      : `<div class="scroll">${screens[id]()}</div>`;
  spots().forEach((el, i) => {
    if (el && before[i] && !toTop) [el.scrollTop, el.scrollLeft] = before[i];
  });
  if (toEnd) {
    const s = app.querySelector(".scroll");
    s.scrollTop = s.scrollHeight;
  }
}
const renderAll = () => FEATURES.forEach((f) => render(f.id));

// ---------- events ----------
const actions = {
  resend() {
    const a = S.auth,
      wait = Math.ceil((a.sentAt + 30000 - Date.now()) / 1000);
    if (wait > 0) a.note = ["bad", `Wait ${wait} seconds to resend.`];
    else
      Object.assign(a, {
        code: newCode(),
        sentAt: Date.now(),
        note: ["ok", "A new code was sent."],
      });
  },
  restartAuth() {
    S.auth = seed().auth;
  },
  prevStep() {
    S.form.step--;
    S.form.error = "";
  },
  nextStep() {
    const f = S.form,
      v = f.values;
    const positive = (x) => +x > 0 && +x <= 999.99;
    const bad = [
      () =>
        !(Number.isInteger(+v.age) && +v.age >= 13 && +v.age <= 100) &&
        "Enter an age from 13 to 100.",
      () =>
        !(
          positive(v.height) &&
          positive(v.weight) &&
          v.body_fat !== "" &&
          +v.body_fat >= 0 &&
          +v.body_fat < 100
        ) && "Enter your height, weight and a body fat from 0 to under 100.",
      () => !positive(v.target_weight) && "Enter a target weight.",
      () => false,
    ][f.step]();
    f.error = bad || "";
    if (bad) return;
    if (f.step < 3) {
      f.step++;
      return;
    }
    const p = { ...v };
    [
      "age",
      "height",
      "weight",
      "body_fat",
      "target_weight",
      "training_days",
    ].forEach((k) => (p[k] = +p[k]));
    if (!nutrition(p).valid) {
      f.error =
        "These values give a calorie target that is too low. Check your measurements.";
      return;
    }
    // A new profile starts a new journey, so old sample logs no longer apply.
    Object.assign(S, {
      profile: p,
      weights: [{ date: daysAgo(0), kg: p.weight }],
      workouts: [],
      sets: [],
      open: null,
      message: {},
      planDay: todayIndex(),
    });
    f.done = true;
    return "all";
  },
  editProfile() {
    S.form.done = false;
    S.form.step = 0;
  },
  day(i) {
    S.planDay = +i;
  },
  open(id) {
    S.open = exercisesFor(schedule(S.profile)[S.planDay], S.profile).find(
      (e) => e.id === +id,
    );
    delete S.message.set;
    return "top";
  },
  select(id) {
    S.lib.selected = CATALOG[id - 1];
    return "top";
  },
  closeGuide(_, phone) {
    if (phone === "plan") S.open = null;
    else S.lib.selected = null;
    return "top";
  },
  complete() {
    S.workouts.push({
      date: daysAgo(0),
      focus: schedule(S.profile)[todayIndex()],
      minutes: 45,
    });
    return "all";
  },
  place(v) {
    S.lib.place = v;
  },
  muscle(m) {
    S.lib.muscle = m;
    S.lib.query = "";
  },
  range(d) {
    S.range = +d;
  },
};

const forms = {
  register(data) {
    const a = S.auth;
    Object.assign(a, {
      username: data.username.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.password,
    });
    const length = new TextEncoder().encode(a.username).length;
    if (!/^\p{L}+$/u.test(a.username) || length < 3 || length > 20)
      a.note = [
        "bad",
        "Username must be 3–20 letters, with no spaces or digits.",
      ];
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email))
      a.note = ["bad", "Enter a valid email address."];
    else if (!passwordRules(a.password).every((r) => r[0]))
      a.note = ["bad", "Your password doesn't meet every rule yet."];
    else
      Object.assign(a, {
        step: "verify",
        password: "",
        code: newCode(),
        sentAt: Date.now(),
        attempts: 0,
        note: null,
      });
  },
  verify({ code }) {
    const a = S.auth;
    if (Date.now() - a.sentAt > 90000)
      a.note = ["bad", "Verification code expired. Resend it."];
    else if (a.attempts >= 5)
      a.note = ["bad", "Too many attempts. Please register again."];
    else if (code !== a.code)
      a.note = [
        "bad",
        `Invalid verification code. ${5 - ++a.attempts} tries left.`,
      ];
    else a.step = "done";
  },
  weight({ kg }, form) {
    S.weights.push({ date: daysAgo(0), kg: round1(+kg) });
    S.message = { [form.dataset.id]: "Weight check-in saved." };
    return "all";
  },
  set(data) {
    const row = {
      id: S.open.id,
      set: +data.set,
      reps: +data.reps,
      kg: round1(+data.kg),
    };
    const old = S.sets.find((s) => s.id === row.id && s.set === row.set);
    if (!old) S.sets.push(row);
    S.message.set =
      old && (old.reps !== row.reps || old.kg !== row.kg)
        ? [
            "bad",
            "This set number already has different values. Saved sets cannot be overwritten.",
          ]
        : ["ok", "Exercise set saved."];
  },
};

const main = document.querySelector("main");
const phoneOf = (el) => el.closest(".app")?.id.slice(4);
function after(phone, result) {
  if (result === "all") renderAll();
  else render(phone, false, result === "top");
}
main.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const phone = phoneOf(el);
  if (el.dataset.act === "ask") return ask(el.dataset.arg);
  after(phone, actions[el.dataset.act](el.dataset.arg, phone));
});
main.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target,
    data = Object.fromEntries(new FormData(form));
  if (form.dataset.form === "chat") return ask(data.text);
  const phone = phoneOf(form);
  after(phone, forms[form.dataset.form](data, form));
});
// Typing updates parts of the screen in place so the input keeps focus.
main.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.input === "password") {
    S.auth.password = el.value;
    document.getElementById("rules").innerHTML = rulesHTML(el.value);
    document.getElementById("meter").style.width =
      passwordRules(el.value).filter((r) => r[0]).length * 20 + "%";
  } else if (el.dataset.input === "search") {
    S.lib.query = el.value;
    document.getElementById("results").innerHTML = libraryResults();
  } else if (el.name === "username") S.auth.username = el.value;
  else if (el.name === "email") S.auth.email = el.value;
  else if (el.dataset.field) S.form.values[el.dataset.field] = el.value;
});
main.addEventListener("change", (e) => {
  if (e.target.dataset.field !== "activity_level") return;
  S.form.values.training_days = ACTIVITY[e.target.value][1][0];
  render("profile");
});
document.getElementById("reset").addEventListener("click", () => {
  S = seed();
  renderAll();
});

renderAll();

// Reveal sections on scroll and highlight the current one in the header.
const reveal = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => e.isIntersecting && e.target.classList.add("seen")),
  { threshold: 0.1 },
);
const current = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      const link = document.querySelector(`#dots a[href="#${e.target.id}"]`);
      link.classList.toggle("on", e.isIntersecting);
    }),
  { rootMargin: "-50% 0px -50% 0px" },
);
document.querySelectorAll(".feature").forEach((s) => {
  reveal.observe(s);
  current.observe(s);
});
