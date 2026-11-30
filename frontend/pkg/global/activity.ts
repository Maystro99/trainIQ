import type { WeightLog, WorkoutLog } from "./home";

export type ExerciseSet = {
  ID: number;
  WorkoutLogID: number;
  ExerciseID: number;
  SetNumber: number;
  Reps: number;
  Weight: number;
  DurationMinutes?: number;
  TimeStamp: string;
};
export type ActivityKind = "weights" | "workouts" | "sets";
export type ActivityRecord = WeightLog | WorkoutLog | ExerciseSet;
export const activityPageSize = 10;

export function positiveInteger(value: string) {
  return (
    /^\d+$/.test(value.trim()) &&
    Number(value) > 0 &&
    Number(value) <= 2147483647
  );
}

export function validSetWeight(value: string) {
  return (
    /^\d+(?:\.\d{1,2})?$/.test(value.trim()) &&
    Number(value) >= 0 &&
    Number(value) <= 9999.99
  );
}

export function nextSetNumber(sets: ExerciseSet[], exerciseId: number) {
  return (
    Math.max(
      0,
      ...sets
        .filter((set) => set.ExerciseID === exerciseId)
        .map((set) => set.SetNumber),
    ) + 1
  );
}

export function activityDate(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString(
    undefined,
    {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    },
  );
}

export function activityTime(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  return ` · ${new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
}

export function isCardio(exercise?: { MuscleGroup?: string } | null) {
  return exercise?.MuscleGroup?.trim().toLowerCase() === "cardio";
}

export function setSummary(
  set: {
    SetNumber: number;
    Reps: number;
    Weight: number;
    DurationMinutes?: number;
  },
  weightText: (value: number) => string,
) {
  if (set.DurationMinutes)
    return `Set ${set.SetNumber} · ${set.DurationMinutes} min`;
  return `Set ${set.SetNumber} · ${set.Reps} reps · ${set.Weight === 0 ? "Bodyweight" : `${weightText(set.Weight)} kg`}`;
}
