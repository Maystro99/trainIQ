export type ProfileData = {
  UserID?: number;
  username?: string;
  age: number;
  gender: string;
  height: number;
  weight: number;
  body_fat: string;
  target_weight: number;
  goal: string;
  activity_level: string;
  training_days: number;
  place: string;
};

export type NutritionPlan = {
  DailyCalories: number;
  Protien: number;
  Carb: number;
  Fat: number;
};
export type WeightLog = {
  ID: number;
  Weight: number;
  LogDate: string;
  Note?: string;
  TimeStamp?: string;
};
export type WorkoutDay = {
  ID: number;
  DayName: string;
  FocusArea: string;
  WorkoutPlanID: number;
};
export type WorkoutLog = {
  ID: number;
  WorkoutDayID: number;
  CompletedDate: string;
  DurationMinutes: number;
  TimeStamp?: string;
  Note?: string;
};
export type ScheduledExercise = {
  ID: number;
  ExerciseID: number;
  SetsCount: number;
  RepsText: string;
  RestSeconds: number;
  ExerciseOrder: number;
  Minutes: string;
};
export type ExerciseInfo = {
  Name: string;
  Instructions: string;
  MuscleGroup: string;
  Equipment: string;
  Difficulty: string;
  VideoURL: string;
  ExerciseType?: string;
};
export type CatalogExercise = ExerciseInfo & { ID: number };
export type ExerciseDetails = ScheduledExercise & ExerciseInfo;

export function readable(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Log dates are assigned by the existing API in UTC.
export function dateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function weekDates(now = new Date()) {
  const monday = new Date(`${dateKey(now)}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(day.getUTCDate() + index);
    return dateKey(day);
  });
}

export function weeklyWorkouts(logs: WorkoutLog[], now = new Date()) {
  const dates = new Set(weekDates(now));
  const today = dateKey(now);
  return new Set(
    logs
      .filter(
        (log) =>
          dates.has(log.CompletedDate.slice(0, 10)) &&
          log.CompletedDate.slice(0, 10) <= today,
      )
      .map((log) => `${log.CompletedDate.slice(0, 10)}:${log.WorkoutDayID}`),
  ).size;
}

export function goalProgress(start: number, current: number, target: number) {
  const distance = target - start;
  const progress =
    distance === 0
      ? current === target
        ? 100
        : 0
      : ((current - start) / distance) * 100;
  const remaining =
    distance === 0
      ? Math.abs(current - target)
      : Math.max(0, (target - current) * Math.sign(distance));
  return {
    percent: Math.round(Math.max(0, Math.min(100, progress))),
    remaining,
  };
}

export function validWeight(value: string) {
  return (
    /^\d+(?:\.\d{1,2})?$/.test(value.trim()) &&
    Number(value) >= 0.01 &&
    Number(value) <= 999.99
  );
}

export function weightLabel(value: number) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
