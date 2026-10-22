import type { ScheduledExercise } from "./home";

export function exercisePrescription(exercise: ScheduledExercise) {
  const work = exercise.Minutes
    ? `${exercise.Minutes} min`
    : `${exercise.SetsCount} sets · ${exercise.RepsText} reps`;
  return (
    work + (exercise.RestSeconds > 0 ? ` · ${exercise.RestSeconds}s rest` : "")
  );
}

export function exerciseVideoURL(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}
