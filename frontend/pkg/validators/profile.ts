export const activityLevels = [
  { value: "sedentary", label: "Sedentary", days: [0] },
  { value: "light", label: "Light", days: [1, 2] },
  { value: "moderate", label: "Moderate", days: [3, 4, 5] },
  { value: "heavy", label: "Heavy", days: [6, 7] },
  { value: "athlete", label: "Athlete", days: [7] },
];

export type ProfileForm = {
  age: string;
  gender: string;
  height: string;
  weight: string;
  body_fat: string;
  target_weight: string;
  goal: string;
  activity_level: string;
  training_days: string;
  place: string;
};

export type ProfileErrors = Partial<Record<keyof ProfileForm, string>>;

const measurement = (value: string) => {
  const number = Number(value.trim());
  return (
    /^\d+(?:\.\d{1,2})?$/.test(value.trim()) &&
    number >= 0.01 &&
    number <= 999.99
  );
};

export function validateProfile(form: ProfileForm): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!/^\d+$/.test(form.age.trim()) || Number(form.age) < 13 || Number(form.age) > 100) {
    errors.age = "Enter a whole-number age from 13 to 100.";
  }
  if (!["male", "female"].includes(form.gender)) {
    errors.gender = "Select your gender.";
  }
  for (const field of ["height", "weight", "target_weight"] as const) {
    if (!measurement(form[field])) {
      errors[field] = "Enter a value from 0.01 to 999.99, with up to 2 decimal places.";
    }
  }
  const bodyFat = form.body_fat.trim().replace(/%$/, "").trim();
  if (
    !/^\d+(?:\.\d+)?$/.test(bodyFat) ||
    Number(bodyFat) < 0 ||
    Number(bodyFat) >= 100 ||
    bodyFat.length > 30
  ) {
    errors.body_fat = "Enter a body fat percentage from 0 to less than 100.";
  }
  if (!["weight_loss", "weight_gain"].includes(form.goal)) {
    errors.goal = "Select your goal.";
  }
  const activity = activityLevels.find(({ value }) => value === form.activity_level);
  if (!activity) errors.activity_level = "Select your activity level.";
  if (!/^\d+$/.test(form.training_days) || !activity?.days.includes(Number(form.training_days))) {
    errors.training_days = "Select training days that match your activity level.";
  }
  if (!["gym", "home"].includes(form.place)) {
    errors.place = "Select where you train.";
  }
  return errors;
}

// The API expects numeric measurements and a string for body fat.
export function profilePayload(form: ProfileForm) {
  return {
    age: Number(form.age),
    gender: form.gender,
    height: Number(form.height),
    weight: Number(form.weight),
    body_fat: form.body_fat.trim().replace(/%$/, "").trim(),
    target_weight: Number(form.target_weight),
    goal: form.goal,
    activity_level: form.activity_level,
    training_days: Number(form.training_days),
    place: form.place,
  };
}
