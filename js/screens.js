// One function per phone. Each returns the HTML for the current state.

const escapeHTML = (value) =>
  String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const readable = (value) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const shortDate = (date) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

// ---------- shared pieces ----------
const note = (message) =>
  message
    ? `<div class="note ${message[0]}" role="status">${message[1]}</div>`
    : "";

const chip = (action, value, label, selected) =>
  `<button class="chip ${selected ? "on" : ""}" data-action="${action}" data-value="${value}">${label}</button>`;

const progressBar = (percent) =>
  `<div class="track"><i style="width:${percent}%"></i></div>`;

const passwordChecklist = (password) =>
  passwordRules(password)
    .map(
      ([ok, label]) =>
        `<li class="${ok ? "ok" : ""}">${ok ? "✓" : "○"} ${label}</li>`,
    )
    .join("");

const passwordStrength = (password) =>
  passwordRules(password).filter(([ok]) => ok).length * 20;

// With `selected`, the days become buttons.
function weekStrip(selected) {
  const days = weekDates().map((date, i) => {
    const done = state.workouts.some((w) => w.date === date);
    const classes = [
      "day",
      i === todayIndex() && "today",
      done && "done",
      selected === i && "on",
    ]
      .filter(Boolean)
      .join(" ");
    const body = `<span>${"MTWTFSS"[i]}</span><b>${done ? "✓" : Number(date.slice(8))}</b>`;
    return selected === undefined
      ? `<div class="${classes}" style="--i:${i}">${body}</div>`
      : `<button class="${classes}" style="--i:${i}" data-action="selectDay" data-value="${i}" aria-label="${DAY_NAMES[i]}">${body}</button>`;
  });
  return `<div class="week">${days.join("")}</div>`;
}

const weightForm = (screen) => `
  <form class="card" data-form="weight" data-screen="${screen}">
    <label class="field">Today's weight (kg)
      <input name="kg" type="number" min="20" max="400" step="0.01" required value="${latestWeight()}">
    </label>
    <button class="btn">Log weight</button>
    ${note(state.messages[screen])}
  </form>`;

const exerciseRow = (exercise, detail) => `
  <button class="item" data-action="openExercise" data-value="${exercise.id}">
    <span><b>${exercise.name}</b><span class="muted">${detail}</span></span>
    <span class="accent">›</span>
  </button>`;

const exerciseGuide = (exercise) => `
  <button class="btn soft" data-action="closeExercise">‹ Back</button>
  <h4>${exercise.name}</h4>
  <div class="tags"><span>${exercise.muscle}</span><span>${readable(exercise.place)}</span></div>
  ${
    exercise.video
      ? `<a class="video" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${exercise.video}"><i>▶</i>Watch exercise video</a>`
      : ""
  }
  <div class="card">
    <h5>Technique</h5>
    <p>Move through a controlled range of motion, keep your core braced and stop if you feel joint pain.</p>
  </div>`;

function weightChart(points, target) {
  if (points.length < 2) {
    return `<p class="muted">Log at least two check-ins to see a trend.</p>`;
  }
  const width = 290;
  const height = 120;
  const values = points.map((p) => p.kg).concat(target);
  const low = Math.min(...values) - 0.5;
  const high = Math.max(...values) + 0.5;
  const first = Date.parse(points[0].date);
  const span = Date.parse(points.at(-1).date) - first || 1;
  const x = (p) => 6 + ((Date.parse(p.date) - first) / span) * (width - 12);
  const y = (kg) => 6 + ((high - kg) / (high - low)) * (height - 12);
  const line = points.map((p) => `${x(p)},${y(p.kg)}`).join(" ");
  const dots = points
    .map(
      (p) =>
        `<circle cx="${x(p)}" cy="${y(p.kg)}" r="4" fill="#2563eb"><title>${shortDate(p.date)}: ${p.kg} kg</title></circle>`,
    )
    .join("");

  return `
    <svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Weight trend">
      <line x1="0" x2="${width}" y1="${y(target)}" y2="${y(target)}" stroke="#166534" stroke-dasharray="5 5"/>
      <polyline points="${line}" pathLength="1" fill="none" stroke="#2563eb" stroke-width="3" stroke-linejoin="round"/>
      ${dots}
    </svg>
    <div class="row muted">
      <span>${shortDate(points[0].date)}</span>
      <span>- - target ${target} kg</span>
      <span>${shortDate(points.at(-1).date)}</span>
    </div>`;
}

// ---------- screens ----------
const SCREENS = {
  signup() {
    const form = state.signup;

    if (form.step === "verify") {
      return `
        <h4>Check your email</h4>
        <p>We sent a 6-digit code to <b>${escapeHTML(form.email)}</b>.</p>
        <div class="note">📩 Demo inbox: your code is <b>${form.code}</b></div>
        <form class="card" data-form="verify">
          <label class="field">Verification code
            <input name="code" inputmode="numeric" maxlength="6" autocomplete="off">
          </label>
          <button class="btn">Verify</button>
          <button type="button" class="btn soft" data-action="resendCode">Resend code</button>
          ${note(form.note)}
        </form>`;
    }

    if (form.step === "done") {
      return `
        <div class="blue"><h4>Account verified ✓</h4><p>Welcome, ${escapeHTML(form.username)}!</p></div>
        <a class="btn" href="#profile">Build my profile</a>
        <button class="btn soft" data-action="restartSignup">Start again</button>`;
    }

    return `
      <div class="auth-hero">
        <span class="mark"></span><b>TrainIQ</b>
        <span>Your plan, your progress, your coach.</span>
      </div>
      <h4>Create your account</h4>
      <form class="card" data-form="register">
        <label class="field">Username
          <input name="username" autocomplete="off" placeholder="letters only" value="${escapeHTML(form.username)}">
        </label>
        <label class="field">Email
          <input name="email" type="email" autocomplete="off" placeholder="you@example.com" value="${escapeHTML(form.email)}">
        </label>
        <label class="field">Password
          <input name="password" type="password" autocomplete="new-password" value="${escapeHTML(form.password)}">
        </label>
        <div class="track"><i id="strength" style="width:${passwordStrength(form.password)}%"></i></div>
        <ul class="rules" id="rules">${passwordChecklist(form.password)}</ul>
        <button class="btn">Send verification code</button>
        ${note(form.note)}
      </form>
      <p class="muted">This is a demo. Don't type a real password.</p>`;
  },

  profile() {
    const { step, values, error, done } = state.builder;

    if (done) {
      const { calories, protein, carbs, fat } = nutritionFor(state.profile);
      const week = weekSchedule(state.profile)
        .map(
          (focus, i) =>
            `<div class="row"><span>${DAY_NAMES[i]}</span><b class="accent">${readable(focus)}</b></div>`,
        )
        .join("");
      return `
        <h4>Your plan is ready 🎉</h4>
        <div class="blue">
          <span class="eyebrow">DAILY TARGET</span>
          <span class="big-num"><span data-count="${calories}">${calories.toLocaleString()}</span> kcal</span>
          <p>${protein} g protein · ${carbs} g carbs · ${fat} g fats</p>
        </div>
        <div class="card"><h5>${readable(splitFor(state.profile))} split</h5>${week}</div>
        <button class="btn soft" data-action="editProfile">Change my answers</button>`;
    }

    const number = (name, label) => `
      <label class="field">${label}
        <input type="number" step="any" data-field="${name}" value="${values[name]}">
      </label>`;
    const select = (name, label, choices) => `
      <label class="field">${label}
        <select data-field="${name}">
          ${choices
            .map(
              ([value, text]) =>
                `<option value="${value}" ${String(values[name]) === String(value) ? "selected" : ""}>${text}</option>`,
            )
            .join("")}
        </select>
      </label>`;

    const pages = [
      {
        title: "About you",
        fields: () =>
          number("age", "Age (years)") +
          select("gender", "Gender", [
            ["male", "Male"],
            ["female", "Female"],
          ]),
      },
      {
        title: "Your measurements",
        fields: () =>
          number("height", "Height (cm)") +
          number("weight", "Current weight (kg)") +
          number("body_fat", "Body fat (%)"),
      },
      {
        title: "Your goal",
        fields: () =>
          select("goal", "Fitness goal", [
            ["weight_loss", "Lose weight"],
            ["weight_gain", "Gain weight"],
          ]) + number("target_weight", "Target weight (kg)"),
      },
      {
        title: "Your training",
        fields: () =>
          select("place", "Training location", [
            ["gym", "Gym"],
            ["home", "Home"],
          ]) +
          select(
            "activity_level",
            "Activity level",
            Object.keys(ACTIVITY_LEVELS).map((key) => [key, readable(key)]),
          ) +
          select(
            "training_days",
            "Training days per week",
            ACTIVITY_LEVELS[values.activity_level].days.map((d) => [
              d,
              `${d} days`,
            ]),
          ),
      },
    ];

    return `
      <span class="eyebrow accent">BUILD YOUR PROFILE · STEP ${step + 1} OF 4</span>
      <div class="steps">${pages.map((_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</div>
      <h4>${pages[step].title}</h4>
      <div class="card">${pages[step].fields()}</div>
      ${error ? note(["bad", error]) : ""}
      <button class="btn" data-action="nextStep">${step === 3 ? "Create profile" : "Next"}</button>
      ${step > 0 ? `<button class="btn soft" data-action="previousStep">Back</button>` : ""}`;
  },

  home() {
    const { profile } = state;
    const { calories, protein, carbs, fat } = nutritionFor(profile);
    const { percent, remaining } = goalProgress();
    const focus = weekSchedule(profile)[todayIndex()];
    const rest = focus === "rest";
    const dates = weekDates();
    const completed = state.workouts.filter((w) => dates.includes(w.date));
    const doneToday = state.workouts.some((w) => w.date === daysAgo(0));
    const message = rest
      ? "Recovery is part of your progress."
      : doneToday
        ? "Completed today. Great work!"
        : `${readable(profile.place)} training. Your next step.`;
    const macros = [
      ["Protein", protein],
      ["Carbs", carbs],
      ["Fats", fat],
    ]
      .map(
        ([label, grams]) =>
          `<div class="tile"><span class="muted">${label}</span><b>${grams} g</b></div>`,
      )
      .join("");

    return `
      <div class="row start">
        <span class="mark"></span>
        <div><b>TrainIQ</b><div class="muted">${shortDate(daysAgo(0))}</div></div>
      </div>
      <div class="blue">
        <span class="eyebrow">TODAY · ${DAY_NAMES[todayIndex()].toUpperCase()}</span>
        <h4>${rest ? "Rest & recharge" : readable(focus)}</h4>
        <p>${message}</p>
        ${rest ? "" : `<a class="btn white" href="#plan">View workout</a>`}
      </div>
      <div class="card">
        <div class="row"><h5>This week</h5><span class="muted">${completed.length} of ${profile.training_days} sessions</span></div>
        ${weekStrip()}
      </div>
      <div class="card">
        <h5>Daily nutrition</h5>
        <span class="big-num"><span data-count="${calories}">${calories.toLocaleString()}</span> <small class="muted">kcal / day</small></span>
        <div class="grid-3">${macros}</div>
      </div>
      <div class="card">
        <div class="row"><h5>Goal progress</h5><b class="accent">${percent}%</b></div>
        ${progressBar(percent)}
        <span class="muted">${remaining} kg to your target of ${profile.target_weight} kg</span>
      </div>
      ${weightForm("home")}`;
  },

  plan() {
    const { profile, sets, plan } = state;

    if (plan.exercise) {
      const { exercise } = plan;
      if (exercise.muscle === "Cardio") return exerciseGuide(exercise);

      const saved = sets.filter((s) => s.id === exercise.id);
      const rows = saved
        .map(
          (s) =>
            `<div class="row"><span>Set ${s.set} · ${s.reps} reps</span><b class="accent">${s.kg ? `${s.kg} kg` : "Bodyweight"}</b></div>`,
        )
        .join("");
      return `${exerciseGuide(exercise)}
        <form class="card" data-form="set">
          <h5>Log a set</h5>
          ${rows}
          <div class="grid-3">
            <label class="field">Set<input name="set" type="number" min="1" required value="${saved.length + 1}"></label>
            <label class="field">Reps<input name="reps" type="number" min="1" required value="10"></label>
            <label class="field">Kg<input name="kg" type="number" min="0" step="0.01" required value="20"></label>
          </div>
          <button class="btn">Save exercise set</button>
          ${note(state.messages.set)}
        </form>`;
    }

    const focus = weekSchedule(profile)[plan.day];
    const rest = focus === "rest";
    const done = state.workouts.some((w) => w.date === weekDates()[plan.day]);
    const today = plan.day === todayIndex();
    let footer = "";
    if (!rest && !today) {
      footer = `<p class="muted">Select today to complete a workout.</p>`;
    } else if (!rest && !done) {
      footer = `<button class="btn" data-action="completeWorkout">Mark workout complete</button>`;
    }

    return `
      <h4>Your plan</h4>
      <div class="blue">
        <h5>${readable(splitFor(profile))}</h5>
        <p>${profile.training_days} training days · ${readable(profile.place)}</p>
      </div>
      ${weekStrip(plan.day)}
      <div class="row">
        <h5>${DAY_NAMES[plan.day]}: ${readable(focus)}</h5>
        ${done ? `<span class="note ok">Completed</span>` : ""}
      </div>
      ${rest ? `<div class="note">No workout today. Give yourself time to recover.</div>` : ""}
      ${exercisesFor(focus, profile)
        .map((e) => exerciseRow(e, e.prescription))
        .join("")}
      ${footer}`;
  },

  library() {
    const { muscle, place, exercise } = state.library;
    if (exercise) return exerciseGuide(exercise);

    const muscles = [...new Set(EXERCISES.map((e) => e.muscle))];
    const places = [
      ["", "All"],
      ["gym", "Gym"],
      ["home", "Home"],
    ];
    const matches = EXERCISES.filter(
      (e) => e.muscle === muscle && (!place || e.place === place),
    );

    return `
      <h4>Exercise library</h4>
      <div class="chips">${places.map(([v, label]) => chip("filterPlace", v, label, place === v)).join("")}</div>
      <div class="chips" data-keep>${muscles.map((m) => chip("filterMuscle", m, m, muscle === m)).join("")}</div>
      ${matches.map((e) => exerciseRow(e, readable(e.place))).join("")}`;
  },

  progress() {
    const { profile, range } = state;
    const { percent, remaining } = goalProgress();
    const since = daysAgo(range - 1);
    const workouts = state.workouts.filter((w) => w.date >= since);
    const minutes = workouts.reduce((total, w) => total + w.minutes, 0);
    // The chart shows the latest check-in of each day.
    const daily = new Map(
      state.weights.filter((w) => w.date >= since).map((w) => [w.date, w]),
    );

    return `
      <h4>Your progress</h4>
      <div class="segmented">${[7, 30, 90].map((d) => chip("selectRange", d, `${d} days`, range === d)).join("")}</div>
      <div class="blue">
        <span class="big-num">${latestWeight()} kg</span>
        <div class="row"><b>${percent}% of your goal</b><span>${remaining} kg to go</span></div>
        ${progressBar(percent)}
        <div class="row muted"><span>Start ${profile.weight} kg</span><span>Target ${profile.target_weight} kg</span></div>
      </div>
      <div class="card"><h5>Weight trend</h5>${weightChart([...daily.values()], profile.target_weight)}</div>
      <div class="grid-2">
        <div class="card"><span class="big-num" data-count="${workouts.length}">${workouts.length}</span><span class="muted">workouts</span></div>
        <div class="card"><span class="big-num" data-count="${minutes}">${minutes}</span><span class="muted">training minutes</span></div>
      </div>
      ${weightForm("progress")}`;
  },

  kito() {
    const { messages, thinking } = state.chat;
    const starters = [
      "What should I train today?",
      "How much protein do I need?",
      "How am I progressing?",
    ];
    const intro = `
      <div class="blue">
        <span class="eyebrow">GUIDANCE BUILT AROUND YOU</span>
        <h5>Your goals. Your pace.</h5>
      </div>
      ${starters.map((q) => `<button class="item" data-action="ask" data-value="${q}"><b>${q}</b></button>`).join("")}`;

    return `
      <h4>KITO</h4>
      <span class="muted">Your AI fitness coach · demo replies are scripted</span>
      ${messages.length ? "" : intro}
      <div class="thread" aria-live="polite">
        ${messages.map((m) => `<div class="msg ${m.fromUser ? "me" : ""}">${escapeHTML(m.text)}</div>`).join("")}
        ${thinking ? `<div class="msg typing" aria-label="KITO is typing"><i></i><i></i><i></i></div>` : ""}
      </div>`;
  },
};
