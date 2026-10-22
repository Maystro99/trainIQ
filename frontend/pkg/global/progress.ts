import {
  dateKey,
  weekDates,
  type ProfileData,
  type WeightLog,
  type WorkoutDay,
  type WorkoutLog,
} from "./home";

export const progressRanges = [7, 30, 90] as const;
export type ProgressRange = (typeof progressRanges)[number];
export type ProgressData = {
  range: ProgressRange;
  profile: ProfileData;
  weights: WeightLog[] | null;
  workouts: WorkoutLog[] | null;
  days: WorkoutDay[] | null;
  incomplete: boolean;
};

export function periodStart(range: ProgressRange, now = new Date()) {
  const start = new Date(`${dateKey(now)}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - range + 1);
  return dateKey(start);
}

export function progressDate(value: string) {
  return new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString(
    undefined,
    {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    },
  );
}

export function periodWeights(
  logs: WeightLog[],
  range: ProgressRange,
  now = new Date(),
) {
  const start = periodStart(range, now);
  const end = dateKey(now);
  return logs
    .filter(
      (log) =>
        log.LogDate.slice(0, 10) >= start && log.LogDate.slice(0, 10) <= end,
    )
    .sort(
      (a, b) =>
        b.LogDate.slice(0, 10).localeCompare(a.LogDate.slice(0, 10)) ||
        b.ID - a.ID,
    );
}

export function latestWeight(logs: WeightLog[], now = new Date()) {
  const end = dateKey(now);
  return (
    logs
      .filter((log) => log.LogDate.slice(0, 10) <= end)
      .sort(
        (a, b) =>
          b.LogDate.slice(0, 10).localeCompare(a.LogDate.slice(0, 10)) ||
          b.ID - a.ID,
      )[0] ?? null
  );
}

export function dailyWeights(
  logs: WeightLog[],
  range: ProgressRange,
  now = new Date(),
) {
  const daily = new Map<string, WeightLog>();
  for (const log of periodWeights(logs, range, now)) {
    const day = log.LogDate.slice(0, 10);
    if (!daily.has(day)) daily.set(day, log);
  }
  return Array.from(daily.values()).reverse();
}

// Match Home: count a workout day once per UTC date, using its latest saved log.
export function periodWorkouts(
  logs: WorkoutLog[],
  range: ProgressRange,
  now = new Date(),
) {
  const start = periodStart(range, now);
  const end = dateKey(now);
  const sessions = new Map<string, WorkoutLog>();
  for (const log of [...logs].sort((a, b) => b.ID - a.ID)) {
    const day = log.CompletedDate.slice(0, 10);
    const key = `${day}:${log.WorkoutDayID}`;
    if (day >= start && day <= end && !sessions.has(key))
      sessions.set(key, log);
  }
  return Array.from(sessions.values()).sort(
    (a, b) =>
      b.CompletedDate.slice(0, 10).localeCompare(
        a.CompletedDate.slice(0, 10),
      ) || b.ID - a.ID,
  );
}

export function workoutWeek(logs: WorkoutLog[], now = new Date()) {
  const end = dateKey(now);
  return weekDates(now).map((date) => ({
    date,
    today: date === end,
    future: date > end,
    completed:
      date <= end &&
      logs.some((log) => log.CompletedDate.slice(0, 10) === date),
  }));
}

export function workoutHistory(
  logs: WorkoutLog[],
  range: ProgressRange,
  now = new Date(),
) {
  const start = periodStart(range, now);
  const end = dateKey(now);
  return logs
    .filter(
      (log) =>
        log.CompletedDate.slice(0, 10) >= start &&
        log.CompletedDate.slice(0, 10) <= end,
    )
    .sort(
      (a, b) =>
        b.CompletedDate.slice(0, 10).localeCompare(
          a.CompletedDate.slice(0, 10),
        ) || b.ID - a.ID,
    );
}
