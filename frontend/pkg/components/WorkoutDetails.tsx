import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { fetchWorkoutExercises } from "../api/home";
import {
  readable,
  type ExerciseDetails,
  type WorkoutDay,
} from "../global/home";
import { exercisePrescription } from "../global/exercise";
import styles from "../css/WorkoutDetails";
import layout from "../css/Layout";
import { colors } from "../css/theme";
import Sheet from "./Sheet";
import ExerciseGuide from "./ExerciseGuide";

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
  const [selected, setSelected] = useState<ExerciseDetails | null>(null);
  useEffect(() => {
    let active = true;
    setError(false);
    setExercises(null);
    setSelected(null);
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
    <Sheet
      title={selected ? selected.Name : `${readable(day.FocusArea)} workout`}
      contentKey={selected?.ID ?? "workout"}
      onClose={selected ? () => setSelected(null) : onClose}
      headerContent={
        selected ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to workout exercises"
            onPress={() => setSelected(null)}
            style={({ pressed }) => [styles.back, pressed && layout.pressed]}
          >
            <Text style={layout.link}>‹ Back to workout</Text>
          </Pressable>
        ) : (
          <Text style={layout.description}>
            {day.DayName} · Your scheduled exercises
          </Text>
        )
      }
    >
      {selected ? (
        <ExerciseGuide exercise={selected} />
      ) : (
        <>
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
            <Pressable
              key={exercise.ID}
              accessibilityRole="button"
              accessibilityLabel={`View ${exercise.Name} instructions and video`}
              onPress={() => setSelected(exercise)}
              style={({ pressed }) => [
                styles.exercise,
                pressed && layout.pressed,
              ]}
            >
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseCopy}>
                  <Text style={layout.value}>
                    {index + 1}. {exercise.Name}
                  </Text>
                  <Text style={layout.description}>
                    {exercisePrescription(exercise)}
                  </Text>
                </View>
                <Text
                  style={styles.arrow}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  ›
                </Text>
              </View>
              <Text style={styles.hint}>Instructions & video</Text>
            </Pressable>
          ))}
        </>
      )}
    </Sheet>
  );
}
