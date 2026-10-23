import { API, APIError } from "./general";
import type { NutritionPlan, ProfileData, WorkoutDay } from "../global/home";
import type { PlanData, PlanSection, WorkoutPlan } from "../global/plan";

async function optionalPlan<T>(
  route: string,
  envelope: string,
): Promise<T | null> {
  try {
    const value = (await API(route, "QUERY", {}, { reportErrors: false }))?.[
      envelope
    ];
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error("Your plan couldn't be read. Please try again.");
    return value as T;
  } catch (error) {
    if (error instanceof APIError && error.status === 404) return null;
    throw error;
  }
}

export async function fetchPlans(): Promise<PlanData> {
  const profile: ProfileData = (
    await API("/profile", "QUERY", {}, { reportErrors: false })
  )?.Profile;
  if (!profile)
    throw new Error("Your profile couldn't be loaded. Please try again.");
  const results = await Promise.allSettled([
    optionalPlan<NutritionPlan>("/plan", "Plan"),
    optionalPlan<WorkoutPlan>("/workout/plan", "WorkoutPlans"),
    API("/workout/days", "QUERY").then((result) => {
      if (!Array.isArray(result?.WorkoutDays))
        throw new Error("Your schedule couldn't be read. Please try again.");
      return result.WorkoutDays as WorkoutDay[];
    }),
  ] as const);

  const sections: PlanSection[] = ["nutrition", "workout", "schedule"];
  const unavailable: PlanSection[] = [];
  results.forEach((result, index) => {
    if (result.status !== "rejected") return;
    if (result.reason instanceof APIError && result.reason.status === 401)
      throw result.reason;
    unavailable.push(sections[index]);
  });
  return {
    profile,
    nutrition: results[0].status === "fulfilled" ? results[0].value : null,
    workout: results[1].status === "fulfilled" ? results[1].value : null,
    days: results[2].status === "fulfilled" ? results[2].value : [],
    unavailable,
  };
}
