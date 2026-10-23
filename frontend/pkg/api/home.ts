import { API, APIError } from "./general";
import { fetchCatalogExercise } from "./exercises";
import {
  weekDates,
  type ExerciseDetails,
  type NutritionPlan,
  type ProfileData,
  type ScheduledExercise,
  type WeightLog,
  type WorkoutDay,
  type WorkoutLog,
} from "../global/home";

export type HomeData = {
  profile: ProfileData;
  plan: NutritionPlan | null;
  days: WorkoutDay[] | null;
  weights: WeightLog[] | null;
  workouts: WorkoutLog[] | null;
  incomplete: boolean;
};

function readList<T>(value: unknown, valid: (row: T) => boolean): T[] {
  if (!Array.isArray(value) || !value.every((row) => row && valid(row)))
    throw new Error("Your overview data couldn't be read. Please try again.");
  return value as T[];
}

async function fetchWeeklyLogs(): Promise<WorkoutLog[]> {
  const logs: WorkoutLog[] = [];
  const monday = weekDates()[0];
  let before = 0;
  while (true) {
    const page = readList<WorkoutLog>(
      (await API("/logs/workout", "QUERY", { limit: 100, before }))
        ?.WorkoutLogs,
      (row) =>
        Number.isSafeInteger(row.ID) &&
        row.ID > 0 &&
        typeof row.CompletedDate === "string" &&
        Number.isFinite(row.DurationMinutes),
    );
    logs.push(...page);
    // The API creates dates on insertion and orders logs by descending ID.
    if (
      page.length < 100 ||
      page.some((log) => log.CompletedDate.slice(0, 10) < monday)
    )
      break;
    const next = page[page.length - 1].ID;
    if (next <= 0 || (before !== 0 && next >= before))
      throw new Error("Couldn't load workout history.");
    before = next;
  }
  return logs;
}

export async function fetchHome(): Promise<HomeData> {
  const profile: ProfileData = (
    await API("/profile", "QUERY", {}, { reportErrors: false })
  ).Profile;
  if (!profile)
    throw new Error("Your profile couldn't be loaded. Please try again.");
  const results = await Promise.allSettled([
    API("/plan", "QUERY").then((result) => {
      const plan = result?.Plan as NutritionPlan;
      if (
        !plan ||
        ![plan.DailyCalories, plan.Protien, plan.Carb, plan.Fat].every(
          Number.isFinite,
        )
      )
        throw new Error("Your nutrition plan couldn't be read.");
      return plan;
    }),
    API("/workout/days", "QUERY").then((result) =>
      readList<WorkoutDay>(
        result?.WorkoutDays,
        (row) =>
          Number.isSafeInteger(row.ID) &&
          Number.isSafeInteger(row.WorkoutPlanID) &&
          typeof row.DayName === "string" &&
          typeof row.FocusArea === "string",
      ),
    ),
    API("/logs/weight", "QUERY", { limit: 1 }).then((result) =>
      readList<WeightLog>(
        result?.WeightLogs,
        (row) =>
          Number.isSafeInteger(row.ID) &&
          row.ID > 0 &&
          typeof row.LogDate === "string" &&
          Number.isFinite(row.Weight),
      ),
    ),
    fetchWeeklyLogs(),
  ] as const);
  // An expired session must not appear as an empty dashboard.
  for (const result of results) {
    if (
      result.status === "rejected" &&
      result.reason instanceof APIError &&
      result.reason.status === 401
    )
      throw result.reason;
  }
  return {
    profile,
    plan: results[0].status === "fulfilled" ? results[0].value : null,
    days: results[1].status === "fulfilled" ? results[1].value : null,
    weights: results[2].status === "fulfilled" ? results[2].value : null,
    workouts: results[3].status === "fulfilled" ? results[3].value : null,
    incomplete: results.some((result) => result.status === "rejected"),
  };
}

export async function fetchWorkoutExercises(
  dayId: number,
): Promise<ExerciseDetails[]> {
  const scheduled: ScheduledExercise[] =
    (await API("/workout/day/exercises", "QUERY", { workout_day_id: dayId }))
      .WorkoutDayExercises ?? [];
  const details = await Promise.all(
    scheduled.map(async (exercise) => {
      const info = await fetchCatalogExercise(exercise.ExerciseID);
      return {
        ...exercise,
        Name: info.Name,
        Instructions: info.Instructions ?? "",
        MuscleGroup: info.MuscleGroup ?? "",
        Equipment: info.Equipment ?? "",
        Difficulty: info.Difficulty ?? "",
        VideoURL: info.VideoURL ?? "",
        ExerciseType: info.ExerciseType ?? "",
      } as ExerciseDetails;
    }),
  );
  return details.sort((a, b) => a.ExerciseOrder - b.ExerciseOrder);
}
