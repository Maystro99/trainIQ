// Plan rules, ported from backend/pkg/helpers.

const ACTIVITY_LEVELS = {
  sedentary: { factor: 1.2, days: [0] },
  light: { factor: 1.375, days: [1, 2] },
  moderate: { factor: 1.55, days: [3, 4, 5] },
  heavy: { factor: 1.725, days: [6, 7] },
  athlete: { factor: 1.9, days: [7] },
};

const SPLITS = {
  cardio: ["cardio"],
  full_body: ["full_body"],
  upper_lower: ["upper", "lower"],
  upper_lower_ppl: ["upper", "lower", "push", "pull", "legs"],
  push_pull_legs: ["push", "pull", "legs"],
  bro_split: ["chest", "back", "shoulders", "legs", "biceps", "triceps", "core"],
};

// Index = training days per week.
const SPLIT_BY_DAYS = [
  "cardio",
  "full_body",
  "full_body",
  "full_body",
  "upper_lower",
  "upper_lower_ppl",
  "push_pull_legs",
  "bro_split",
];

const LOWER_BODY = ["Quadriceps", "Hamstrings", "Glutes", "Calves", "Core"];
const repeat = (muscle) => [muscle, muscle, muscle];

const MUSCLES_BY_FOCUS = {
  full_body: [
    "Quadriceps",
    "Hamstrings",
    "Chest",
    "Back and Lats",
    "Shoulders",
    "Core",
  ],
  upper: ["Chest", "Back and Lats", "Shoulders", "Biceps", "Triceps"],
  lower: LOWER_BODY,
  legs: LOWER_BODY,
  push: ["Chest", "Chest", "Shoulders", "Triceps"],
  pull: ["Back and Lats", "Back and Lats", "Biceps", "Forearms"],
  chest: repeat("Chest"),
  back: repeat("Back and Lats"),
  shoulders: repeat("Shoulders"),
  biceps: repeat("Biceps"),
  triceps: repeat("Triceps"),
  core: repeat("Core"),
};

function nutritionFor(profile) {
  const { age, gender, height, weight, body_fat, goal } = profile;
  const leanMass = weight * (1 - body_fat / 100);
  const bmr =
    body_fat === 0
      ? 10 * weight + 6.25 * height - 5 * age + (gender === "female" ? -161 : 5)
      : 370 + 21.6 * leanMass;
  const tdee = bmr * ACTIVITY_LEVELS[profile.activity_level].factor;
  const calories = Math.trunc(tdee) + (goal === "weight_loss" ? -400 : 400);
  const protein = Math.round(2 * leanMass);
  const fat = Math.round(0.88 * leanMass);
  const remaining = calories - protein * 4 - fat * 9;

  return {
    calories,
    protein,
    fat,
    carbs: Math.trunc(Math.max(remaining, 0) / 4),
    valid: remaining >= 0,
  };
}

const splitFor = (profile) => SPLIT_BY_DAYS[profile.training_days];

// Monday to Sunday, with the training sessions spread across the week.
function weekSchedule(profile) {
  const days = profile.training_days;
  const cycle = SPLITS[splitFor(profile)];
  const week = Array(7).fill("rest");

  for (let session = 0; session < days; session++) {
    week[Math.floor((session * 7) / days)] = cycle[session % cycle.length];
  }
  return week;
}

function exercisesFor(focus, profile) {
  const muscles = MUSCLES_BY_FOCUS[focus];
  if (!muscles) return [];

  const available = EXERCISES.filter((e) => e.place === profile.place);
  const used = {};
  const strength = muscles.map((muscle) => {
    const pool = available.filter((e) => e.muscle === muscle);
    used[muscle] = (used[muscle] ?? -1) + 1;
    return {
      ...pool[used[muscle] % pool.length],
      prescription: "3 sets · 8-12 reps · 90s rest",
    };
  });
  // The small sample catalog can repeat an exercise, so keep each one once.
  const unique = [...new Map(strength.map((e) => [e.id, e])).values()];

  const cardio = available.find((e) => e.muscle === "Cardio");
  const minutes = profile.goal === "weight_loss" ? "30-45 min" : "20-30 min";
  return [...unique, { ...cardio, prescription: minutes }];
}
