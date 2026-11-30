import { API, APIError } from "./general";
import {
  activityPageSize,
  type ActivityKind,
  type ActivityRecord,
  type ExerciseSet,
} from "../global/activity";
import type { ScheduledExercise, WeightLog, WorkoutLog } from "../global/home";

// These flows show errors inline, including expected missing historical schedules.
const request = (route: string, method: string, data = {}) =>
  API(route, method, data, { reportErrors: false });

const routes = {
  weights: ["/logs/weight", "WeightLogs"],
  workouts: ["/logs/workout", "WorkoutLogs"],
  sets: ["/logs/exercise", "ExerciseLogs"],
} as const;

export async function fetchActivityPage(
  kind: ActivityKind,
  before = 0,
  dayId?: number,
): Promise<ActivityRecord[]> {
  const [route, envelope] = routes[kind];
  const rows = (
    await request(route, "QUERY", {
      limit: activityPageSize,
      before,
      ...(kind === "workouts" && dayId ? { workout_day_id: dayId } : {}),
    })
  )?.[envelope];
  if (
    !Array.isArray(rows) ||
    !rows.every(
      (row) =>
        row &&
        Number.isSafeInteger(row.ID) &&
        row.ID > 0 &&
        (!before || row.ID < before),
    )
  )
    throw new Error("Your activity history couldn't be read.");
  return rows;
}

export async function fetchActivityRecord(
  kind: "weights",
  id: number,
): Promise<WeightLog>;
export async function fetchActivityRecord(
  kind: "workouts",
  id: number,
): Promise<WorkoutLog>;
export async function fetchActivityRecord(
  kind: "sets",
  id: number,
): Promise<ExerciseSet>;
export async function fetchActivityRecord(
  kind: ActivityKind,
  id: number,
): Promise<ActivityRecord> {
  const [route, envelope] = routes[kind];
  const row = (await request(route, "QUERY", { id }))?.[envelope];
  if (!row || row.ID !== id)
    throw new Error("This activity record couldn't be loaded.");
  return row;
}

export async function fetchWorkoutSets(workoutId: number) {
  const sets = new Map<number, ExerciseSet>();
  let before = 0;
  while (true) {
    const page = (
      await request("/logs/exercise", "QUERY", {
        workout_log_id: workoutId,
        limit: 100,
        before,
      })
    )?.ExerciseLogs;
    if (
      !Array.isArray(page) ||
      !page.every(
        (row) =>
          row &&
          row.WorkoutLogID === workoutId &&
          Number.isSafeInteger(row.ID) &&
          row.ID > 0 &&
          (!before || row.ID < before),
      )
    )
      throw new Error("The recorded exercise sets couldn't be read.");
    for (const set of page as ExerciseSet[]) sets.set(set.ID, set);
    if (page.length < 100) break;
    before = page[page.length - 1].ID;
  }
  return Array.from(sets.values()).sort(
    (a, b) =>
      a.ExerciseID - b.ExerciseID || a.SetNumber - b.SetNumber || a.ID - b.ID,
  );
}

export async function fetchScheduledRows(
  dayId: number,
): Promise<ScheduledExercise[]> {
  try {
    const rows = (
      await request("/workout/day/exercises", "QUERY", {
        workout_day_id: dayId,
      })
    )?.WorkoutDayExercises;
    if (!Array.isArray(rows))
      throw new Error("The scheduled exercises couldn't be loaded.");
    return rows;
  } catch (error) {
    // Existing workout history remains usable after a plan/day is removed.
    if (error instanceof APIError && error.status === 404) return [];
    throw error;
  }
}

export function saveWorkout(dayId: number, duration: number, note: string) {
  return request("/logs/workout", "POST", {
    workout_day_id: dayId,
    duration_minutes: duration,
    note: note.trim(),
  });
}

export function saveExerciseSet(
  workoutId: number,
  exerciseId: number,
  set: number,
  reps: number,
  weight: number,
  minutes = 0,
) {
  return request("/logs/exercise", "POST", {
    workout_log_id: workoutId,
    exercise_id: exerciseId,
    set_number: set,
    reps,
    weight,
    duration_minutes: minutes,
  });
}
