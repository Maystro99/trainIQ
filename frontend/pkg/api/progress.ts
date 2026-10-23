import { API, APIError } from "./general";
import {
  periodStart,
  type ProgressData,
  type ProgressRange,
} from "../global/progress";
import type {
  ProfileData,
  WeightLog,
  WorkoutDay,
  WorkoutLog,
} from "../global/home";

// The API assigns UTC dates on insertion and pages by descending insertion ID.
async function recentLogs<T extends { ID: number }>(
  route: string,
  envelope: string,
  since: string,
  date: (row: T) => string,
): Promise<T[]> {
  const records = new Map<number, T>();
  let before = 0;
  while (true) {
    const page = (await API(route, "QUERY", { limit: 100, before }))?.[
      envelope
    ];
    if (
      !Array.isArray(page) ||
      !page.every(
        (row) =>
          row &&
          Number.isSafeInteger(row.ID) &&
          row.ID > 0 &&
          typeof date(row) === "string" &&
          /^\d{4}-\d{2}-\d{2}/.test(date(row)),
      )
    )
      throw new Error("Your progress history couldn't be read.");
    for (const row of page as T[]) records.set(row.ID, row);
    if (page.length < 100 || page.some((row) => date(row).slice(0, 10) < since))
      break;
    const next = page[page.length - 1].ID;
    if (before !== 0 && next >= before)
      throw new Error("Your progress history couldn't be paged.");
    before = next;
  }
  return Array.from(records.values());
}

export async function fetchProgress(
  range: ProgressRange,
  now = new Date(),
): Promise<ProgressData> {
  const profile: ProfileData = (
    await API("/profile", "QUERY", {}, { reportErrors: false })
  )?.Profile;
  if (!profile) throw new Error("Your profile couldn't be loaded.");
  const since = periodStart(range, now);
  const results = await Promise.allSettled([
    recentLogs<WeightLog>(
      "/logs/weight",
      "WeightLogs",
      since,
      (row) => row.LogDate,
    ),
    recentLogs<WorkoutLog>(
      "/logs/workout",
      "WorkoutLogs",
      since,
      (row) => row.CompletedDate,
    ),
    API("/workout/days", "QUERY").then((result) => {
      if (!Array.isArray(result?.WorkoutDays))
        throw new Error("Your workout names couldn't be loaded.");
      return result.WorkoutDays as WorkoutDay[];
    }),
  ] as const);
  for (const result of results) {
    if (
      result.status === "rejected" &&
      result.reason instanceof APIError &&
      result.reason.status === 401
    )
      throw result.reason;
  }
  return {
    range,
    profile,
    weights: results[0].status === "fulfilled" ? results[0].value : null,
    workouts: results[1].status === "fulfilled" ? results[1].value : null,
    days: results[2].status === "fulfilled" ? results[2].value : null,
    incomplete: results.some((result) => result.status === "rejected"),
  };
}
