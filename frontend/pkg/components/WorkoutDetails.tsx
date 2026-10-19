import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { fetchWorkoutExercises } from "../api/home";
import {
  readable,
  type ExerciseDetails,
  type WorkoutDay,
} from "../global/home";
import styles from "../css/Home";
import layout from "../css/Layout";
import { colors } from "../css/theme";
import Sheet from "./Sheet";

export default function WorkoutDetails({
  day,
  onClose,
}: {
  day: WorkoutDay;
  onClose: () => void;
}) {
  const [exercises, setExercises] = useState<ExerciseDetails[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    setExercises(null);
    fetchWorkoutExercises(day.ID)
      .then((result) => {
        if (active) setExercises(result);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [day.ID, attempt]);

  return (
    <Sheet title={`${readable(day.FocusArea)} workout`} onClose={onClose}>
      <Text style={layout.description}>
        {day.DayName} · Your scheduled exercises
      </Text>
      {!exercises && !error ? (
        <ActivityIndicator
          accessibilityLabel="Loading exercises"
          color={colors.primary}
        />
      ) : null}
      {error ? (
        <View style={styles.section}>
          <Text accessibilityRole="alert" style={layout.error}>
            Your exercises couldn't be loaded.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAttempt((value) => value + 1)}
            style={layout.secondaryButton}
          >
            <Text style={layout.link}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {exercises?.length === 0 ? (
        <Text style={layout.description}>
          No exercises have been assigned to this workout yet.
        </Text>
      ) : null}
      {exercises?.map((exercise, index) => (
        <View key={exercise.ID} style={styles.exercise}>
          <Text style={layout.value}>
            {index + 1}. {exercise.Name}
          </Text>
          <Text style={layout.description}>
            {exercise.Minutes
              ? `${exercise.Minutes} min`
              : `${exercise.SetsCount} sets · ${exercise.RepsText} reps`}
            {exercise.RestSeconds > 0 ? ` · ${exercise.RestSeconds}s rest` : ""}
          </Text>
          {exercise.Instructions ? (
            <Text style={styles.statHint}>{exercise.Instructions}</Text>
          ) : null}
        </View>
      ))}
    </Sheet>
  );
}
