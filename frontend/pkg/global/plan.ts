import {
  readable,
  weekDates,
  type NutritionPlan,
  type ProfileData,
  type WorkoutDay,
} from "./home";

export type WorkoutPlan = {
  ID: number;
  Type: string;
  Goal: string;
  Days: number;
};
export type PlanSection = "nutrition" | "workout" | "schedule";
export type PlanData = {
  profile: ProfileData;
  nutrition: NutritionPlan | null;
  workout: WorkoutPlan | null;
  days: WorkoutDay[];
  unavailable: PlanSection[];
};

export const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function planWeek(days: WorkoutDay[], planId: number, now = new Date()) {
  const dates = weekDates(now);
  const today = now.toISOString().slice(0, 10);
  return weekdays.map((name, index) => ({
    name,
    date: dates[index],
    today: dates[index] === today,
    // Missing days stay missing; never invent scheduled rest days.
    day:
      days.find(
        (day) => day.WorkoutPlanID === planId && day.DayName === name,
      ) ?? null,
  }));
}

export function splitLabel(type: string) {
  const labels: Record<string, string> = {
    cardio: "Cardio",
    full_body: "Full body",
    upper_lower: "Upper / lower",
    upper_lower_ppl: "Upper / lower + push / pull / legs",
    push_pull_legs: "Push / pull / legs",
    pull_push_legs: "Pull / push / legs",
    bro_split: "Muscle group split",
  };
  return labels[type] ?? readable(type);
}

export function goalLabel(goal: string) {
  return goal === "weight_loss"
    ? "Lose weight"
    : goal === "weight_gain"
      ? "Gain weight"
      : readable(goal);
}
