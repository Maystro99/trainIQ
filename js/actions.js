// Everything the visitor can do inside the phones.

const ALL_PHONES = Object.keys(SCREENS);
const renderAll = (options) => ALL_PHONES.forEach((id) => render(id, options));

// Redraws every other phone quietly, and the active one with its animation.
function renderShared(active, options) {
  ALL_PHONES.filter((id) => id !== active).forEach((id) => render(id));
  render(active, options);
}

function ask(question) {
  const { chat } = state;
  if (chat.thinking || !question.trim()) return;

  chat.messages.push({ fromUser: true, text: question.trim() });
  chat.thinking = true;
  render("kito", { toEnd: true });

  setTimeout(() => {
    chat.messages.push({ fromUser: false, text: coachReply(question) });
    chat.thinking = false;
    render("kito", { toEnd: true });
  }, 900);
}

function profileError(step, values) {
  const positive = (v) => Number(v) > 0 && Number(v) <= 999.99;
  const { age, height, weight, body_fat, target_weight } = values;

  if (step === 0 && !(Number.isInteger(+age) && age >= 13 && age <= 100)) {
    return "Enter an age from 13 to 100.";
  }
  const measured =
    positive(height) &&
    positive(weight) &&
    body_fat !== "" &&
    body_fat >= 0 &&
    body_fat < 100;
  if (step === 1 && !measured) {
    return "Enter your height, weight and a body fat from 0 to under 100.";
  }
  if (step === 2 && !positive(target_weight)) return "Enter a target weight.";
  return "";
}

function createProfile(values) {
  const profile = { ...values };
  for (const key of [
    "age",
    "height",
    "weight",
    "body_fat",
    "target_weight",
    "training_days",
  ]) {
    profile[key] = Number(profile[key]);
  }
  if (!nutritionFor(profile).valid) {
    state.builder.error =
      "These values give a calorie target that is too low. Check your measurements.";
    return render("profile");
  }

  // A new profile starts a new journey, so the old sample logs are cleared.
  Object.assign(state, {
    profile,
    weights: [{ date: daysAgo(0), kg: profile.weight }],
    workouts: [],
    sets: [],
    messages: {},
    plan: { day: todayIndex(), exercise: null },
  });
  state.builder.done = true;
  renderShared("profile", { enter: true });
  celebrate("profile");
}

// Click handlers, keyed by data-action. Each gets (value, phoneId).
const ACTIONS = {
  ask,

  resendCode() {
    const form = state.signup;
    const wait = Math.ceil((form.sentAt + 30_000 - Date.now()) / 1000);
    if (wait > 0) {
      form.note = ["bad", `Wait ${wait} seconds to resend.`];
    } else {
      Object.assign(form, {
        code: newCode(),
        sentAt: Date.now(),
        note: ["ok", "A new code was sent."],
      });
    }
    render("signup");
  },

  restartSignup() {
    state.signup = emptySignup();
    render("signup", { enter: true });
  },

  previousStep() {
    state.builder.step--;
    state.builder.error = "";
    render("profile", { enter: true });
  },

  nextStep() {
    const builder = state.builder;
    builder.error = profileError(builder.step, builder.values);
    if (builder.error) return render("profile");
    if (builder.step === 3) return createProfile(builder.values);
    builder.step++;
    render("profile", { enter: true });
  },

  editProfile() {
    Object.assign(state.builder, { done: false, step: 0 });
    render("profile", { enter: true });
  },

  selectDay(day) {
    state.plan.day = Number(day);
    render("plan");
  },

  openExercise(id, phone) {
    const exercise = EXERCISES.find((e) => e.id === Number(id));
    state[phone].exercise = exercise;
    delete state.messages.set;
    render(phone, { enter: true });
  },

  closeExercise(_, phone) {
    state[phone].exercise = null;
    render(phone, { enter: true });
  },

  completeWorkout() {
    const focus = weekSchedule(state.profile)[todayIndex()];
    state.workouts.push({ date: daysAgo(0), focus, minutes: 45 });
    renderShared("plan");
    celebrate("plan");
  },

  filterPlace(place) {
    state.library.place = place;
    render("library");
  },

  filterMuscle(muscle) {
    state.library.muscle = muscle;
    render("library");
  },

  selectRange(days) {
    state.range = Number(days);
    render("progress", { enter: true });
  },
};

// Submit handlers, keyed by data-form. Each gets (fields, formElement).
const FORMS = {
  chat: ({ text }) => ask(text),

  register({ username, email, password }) {
    const form = state.signup;
    Object.assign(form, {
      username: username.trim(),
      email: email.trim().toLowerCase(),
      password,
    });
    const bytes = new TextEncoder().encode(form.username).length;

    if (!/^\p{L}+$/u.test(form.username) || bytes < 3 || bytes > 20) {
      form.note = ["bad", "Username must be 3–20 letters, with no spaces."];
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) {
      form.note = ["bad", "Enter a valid email address."];
    } else if (!passwordRules(password).every(([ok]) => ok)) {
      form.note = ["bad", "Your password doesn't meet every rule yet."];
    } else {
      Object.assign(form, {
        step: "verify",
        password: "",
        code: newCode(),
        sentAt: Date.now(),
        attempts: 0,
        note: null,
      });
      return render("signup", { enter: true });
    }
    render("signup");
  },

  verify({ code }) {
    const form = state.signup;

    if (Date.now() - form.sentAt > 90_000) {
      form.note = ["bad", "Verification code expired. Resend it."];
    } else if (form.attempts >= 5) {
      form.note = ["bad", "Too many attempts. Please register again."];
    } else if (code !== form.code) {
      form.attempts++;
      form.note = ["bad", `Invalid code. ${5 - form.attempts} tries left.`];
    } else {
      form.step = "done";
      render("signup", { enter: true });
      return celebrate("signup");
    }
    render("signup");
  },

  weight({ kg }, form) {
    const { screen } = form.dataset;
    state.weights.push({ date: daysAgo(0), kg: round2(Number(kg)) });
    state.messages = { [screen]: ["ok", "Weight check-in saved."] };
    renderShared(screen);
  },

  set(fields) {
    const row = {
      id: state.plan.exercise.id,
      set: Number(fields.set),
      reps: Number(fields.reps),
      kg: round2(Number(fields.kg)),
    };
    const saved = state.sets.find((s) => s.id === row.id && s.set === row.set);
    const conflict = saved && (saved.reps !== row.reps || saved.kg !== row.kg);
    if (!saved) state.sets.push(row);
    state.messages.set = conflict
      ? ["bad", "This set number is already saved and can't be overwritten."]
      : ["ok", "Exercise set saved."];
    render("plan");
  },
};

// Typing updates only what it must, so the input keeps its focus.
function handleInput({ target }) {
  const { name, value, dataset } = target;

  if (dataset.field) {
    state.builder.values[dataset.field] = value;
  } else if (["username", "email", "password"].includes(name)) {
    state.signup[name] = value;
    if (name === "password") {
      document.getElementById("rules").innerHTML = passwordChecklist(value);
      document.getElementById("strength").style.width =
        `${passwordStrength(value)}%`;
    }
  }
}

// The training days on offer depend on the activity level.
function handleChange({ target }) {
  if (target.dataset.field !== "activity_level") return;
  state.builder.values.training_days = ACTIVITY_LEVELS[target.value].days[0];
  render("profile");
}

function bindPhoneEvents(root) {
  const phoneOf = (el) => el.closest(".app").id.replace("app-", "");

  root.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (el) ACTIONS[el.dataset.action](el.dataset.value, phoneOf(el));
  });
  root.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const fields = Object.fromEntries(new FormData(form));
    FORMS[form.dataset.form](fields, form);
  });
  root.addEventListener("input", handleInput);
  root.addEventListener("change", handleChange);
}
