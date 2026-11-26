import { API } from "./general";
import type { CatalogExercise } from "../global/home";

const request = (data: object) =>
  API("/exercise", "QUERY", data, { reportErrors: false });

// Match the catalog's existing muscle-group names.
export const muscleGroups = [
  "Chest",
  "Back and Lats",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Forearms",
  "Quadriceps",
  "Hamstrings",
  "Glutes",
  "Hip Abductors",
  "Hip Adductors",
  "Calves",
  "Lower Back",
  "Core",
  "Full Body",
  "Cardio",
];
export const catalogPageSize = 20;
// Where the exercise is done; "" means any place.
export type Place = "" | "gym" | "home";
export const places: { value: Place; label: string }[] = [
  { value: "", label: "All" },
  { value: "gym", label: "Gym" },
  { value: "home", label: "Home" },
];
const cache = new Map<
  number,
  { expires: number; promise: Promise<CatalogExercise> }
>();
let catalogQueue: Promise<unknown> = Promise.resolve();
let nextRequest = 0;

function catalogRecord(value: unknown): CatalogExercise {
  const item = value as CatalogExercise;
  if (
    !item ||
    !Number.isSafeInteger(item.ID) ||
    item.ID <= 0 ||
    typeof item.Name !== "string"
  )
    throw new Error("This exercise couldn't be read.");
  return {
    ID: item.ID,
    Name: item.Name,
    Instructions: item.Instructions ?? "",
    MuscleGroup: item.MuscleGroup ?? "",
    Equipment: item.Equipment ?? "",
    Difficulty: item.Difficulty ?? "",
    VideoURL: item.VideoURL ?? "",
    ExerciseType: item.ExerciseType ?? "",
  };
}

export async function fetchCatalogPage(
  muscle: string,
  after = 0,
  place: Place = "",
) {
  const result = (
    await request({
      muscle_group: muscle,
      ...(place ? { place } : {}),
      lastId: after,
      steps: catalogPageSize,
    })
  )?.Exercises;
  if (!Array.isArray(result))
    throw new Error("The exercise library couldn't be loaded.");
  const page = result.map(catalogRecord);
  for (const exercise of page)
    cache.set(exercise.ID, {
      expires: Date.now() + 300000,
      promise: Promise.resolve(exercise),
    });
  return page;
}

export function fetchCatalogExercise(id: number): Promise<CatalogExercise> {
  const cached = cache.get(id);
  if (cached && cached.expires > Date.now()) return cached.promise;
  // Space uncached lookups so a history page doesn't burst past the API throttle.
  const promise = catalogQueue.then(async () => {
    const delay = Math.max(0, nextRequest - Date.now());
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    nextRequest = Date.now() + 220;
    const exercise = catalogRecord((await request({ id }))?.Exercises);
    if (exercise.ID !== id)
      throw new Error(
        "The exercise response didn't match the selected exercise.",
      );
    return exercise;
  });
  catalogQueue = promise.catch(() => undefined);
  cache.set(id, { expires: Date.now() + 300000, promise });
  void promise.catch(() => {
    if (cache.get(id)?.promise === promise) cache.delete(id);
  });
  return promise;
}
