// A few sample exercises, copied from the app's catalog.
// Order: name, muscle group, YouTube video id.
const EXERCISE_ROWS = {
  gym: [
    ["Barbell Back Squat", "Quadriceps", "gcNh17Ckjgg"],
    ["Romanian Deadlift", "Hamstrings", "3VXmecChYYM"],
    ["Barbell Hip Thrust", "Glutes", "pUdIL5x0fWg"],
    ["Standing Calf Raise", "Calves", "k8ipHzKeAkQ"],
    ["Barbell Bench Press", "Chest", "4Y2ZdHCOXok"],
    ["Incline Dumbbell Press", "Chest", "OC7Qs_SAO2E"],
    ["Wide-Grip Lat Pulldown", "Back and Lats", "SALxEARiMkw"],
    ["Seated Cable Row", "Back and Lats", "vwHG9Jfu4sw"],
    ["Barbell Overhead Press", "Shoulders", "KP1sYz2VICk"],
    ["Barbell Curl", "Biceps", "kwG2ipFRgfo"],
    ["Cable Triceps Pushdown", "Triceps", "-zLyUAo1gMw"],
    ["Barbell Wrist Curl", "Forearms", "3VLTzIrnb5g"],
    ["Cable Crunch", "Core", "QR3vANGukK8"],
    ["Treadmill Walking", "Cardio", ""],
  ],
  home: [
    ["Bodyweight Squat", "Quadriceps", "8uoaYwS6iFM"],
    ["Towel Hamstring Curl", "Hamstrings", "Dlazt593cuA"],
    ["Glute Bridge", "Glutes", "Q_Bpj91Yiis"],
    ["Standing Single-Leg Calf Raise", "Calves", "6eaj-o0ES4Y"],
    ["Standard Push-Up", "Chest", "WDIpL0pjun0"],
    ["Incline Push-Up", "Chest", "cfns5VDVVvk"],
    ["Resistance Band Row", "Back and Lats", "LSkyinhmA8k"],
    ["Doorway Row", "Back and Lats", "laxlC3wq6sU"],
    ["Pike Push-Up", "Shoulders", "lIZ_C4VJnmc"],
    ["Backpack Curl", "Biceps", "BXKkpRdgqao"],
    ["Chair Triceps Dip", "Triceps", "6kALZikXxLc"],
    ["Backpack Wrist Curl", "Forearms", "3VLTzIrnb5g"],
    ["Forearm Plank", "Core", "A2b2EmIg0dA"],
    ["Walking in Place", "Cardio", ""],
  ],
};

const EXERCISES = Object.entries(EXERCISE_ROWS)
  .flatMap(([place, rows]) => rows.map((row) => [place, ...row]))
  .map(([place, name, muscle, video], index) => ({
    id: index + 1,
    name,
    muscle,
    place,
    video,
  }));

const SAMPLE_PROFILE = {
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

// [days ago, kg]
const SAMPLE_WEIGHTS = [
  [28, 79.2],
  [14, 78.1],
  [3, 76.9],
];

// [days ago, focus, minutes]
const SAMPLE_WORKOUTS = [
  [6, "upper", 50],
  [3, "lower", 45],
];
