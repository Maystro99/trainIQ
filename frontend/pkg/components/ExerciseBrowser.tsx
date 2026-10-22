import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { APIError } from "../api/general";
import {
  catalogPageSize,
  fetchCatalogPage,
  muscleGroups,
} from "../api/exercises";
import { readable, type CatalogExercise } from "../global/home";
import { replacePage } from "../global/navigation";
import ActionButton from "./ActionButton";
import styles from "../css/WorkoutDetails";
import layout from "../css/Layout";
import { colors } from "../css/theme";

export default function ExerciseBrowser({
  onSelect,
}: {
  onSelect: (exercise: CatalogExercise) => void;
}) {
  const [muscle, setMuscle] = useState("Chest");
  const [items, setItems] = useState<CatalogExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [more, setMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    const current = ++generation.current;
    pending.current = true;
    setItems([]);
    setLoading(true);
    setError(false);
    setMore(false);
    fetchCatalogPage(muscle)
      .then((page) => {
        if (generation.current !== current) return;
        setItems(page);
        setMore(page.length === catalogPageSize);
      })
      .catch((reason) => {
        if (generation.current !== current) return;
        if (reason instanceof APIError && reason.status === 401)
          replacePage("Login");
        else setError(true);
      })
      .finally(() => {
        if (generation.current === current) {
          pending.current = false;
          setLoading(false);
        }
      });
    return () => {
      generation.current++;
    };
  }, [muscle, attempt]);

  async function loadMore() {
    if (pending.current || !more || !items.length) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    const current = generation.current;
    const after = items[items.length - 1].ID;
    try {
      const page = await fetchCatalogPage(muscle, after);
      if (generation.current !== current) return;
      if (page.some((item) => item.ID <= after))
        throw new Error("Invalid exercise page");
      setItems((previous) =>
        Array.from(
          new Map(
            [...previous, ...page].map((item) => [item.ID, item]),
          ).values(),
        ),
      );
      setMore(page.length === catalogPageSize);
    } catch (reason) {
      if (generation.current === current) {
        if (reason instanceof APIError && reason.status === 401)
          replacePage("Login");
        else setError(true);
      }
    } finally {
      if (generation.current === current) {
        pending.current = false;
        setLoading(false);
      }
    }
  }

  return (
    <>
      <Text style={layout.label}>Choose a muscle group</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {muscleGroups.map((group) => (
          <Pressable
            key={group}
            accessibilityRole="button"
            accessibilityState={{ selected: group === muscle }}
            onPress={() => setMuscle(group)}
            style={[styles.chip, group === muscle && styles.chipSelected]}
          >
            <Text
              style={[
                styles.chipText,
                group === muscle && styles.chipSelectedText,
              ]}
            >
              {group}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading && !items.length ? (
        <ActivityIndicator
          accessibilityLabel="Loading exercise library"
          color={colors.primary}
        />
      ) : null}
      {error ? (
        <View style={styles.section}>
          <Text accessibilityRole="alert" style={layout.error}>
            The exercises couldn't be loaded.
          </Text>
          <ActionButton
            title="Try again"
            disabled={loading}
            onPress={() =>
              items.length ? void loadMore() : setAttempt((value) => value + 1)
            }
            secondary
          />
        </View>
      ) : null}
      {!loading && !error && !items.length ? (
        <Text style={layout.description}>
          No exercises are available for this muscle group yet.
        </Text>
      ) : null}
      {items.map((exercise) => (
        <Pressable
          key={exercise.ID}
          accessibilityRole="button"
          accessibilityLabel={`View ${exercise.Name}`}
          onPress={() => onSelect(exercise)}
          style={({ pressed }) => [styles.exercise, pressed && layout.pressed]}
        >
          <View style={styles.exerciseHeader}>
            <View style={styles.exerciseCopy}>
              <Text style={layout.value}>{exercise.Name}</Text>
              <Text style={layout.label}>
                {[
                  exercise.ExerciseType ? readable(exercise.ExerciseType) : "",
                  exercise.Difficulty,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </View>
        </Pressable>
      ))}
      {more ? (
        <ActionButton
          title="Load more exercises"
          onPress={loadMore}
          busy={loading}
          secondary
        />
      ) : null}
    </>
  );
}
