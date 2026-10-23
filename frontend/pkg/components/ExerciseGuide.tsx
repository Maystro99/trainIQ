import { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  Text,
  View,
} from "react-native";
import { exercisePrescription, exerciseVideoURL } from "../global/exercise";
import {
  type ExerciseInfo,
  type ScheduledExercise,
  readable,
} from "../global/home";
import styles from "../css/WorkoutDetails";
import layout from "../css/Layout";
import { colors } from "../css/theme";

export default function ExerciseGuide({
  exercise,
  prescription,
}: {
  exercise: ExerciseInfo;
  prescription?: ScheduledExercise;
}) {
  const [opening, setOpening] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const videoURL = exerciseVideoURL(exercise.VideoURL);

  async function watchVideo() {
    if (!videoURL || opening) return;
    setOpening(true);
    setVideoError(false);
    try {
      await Linking.openURL(videoURL);
    } catch {
      setVideoError(true);
    } finally {
      setOpening(false);
    }
  }

  return (
    <>
      {prescription ? (
        <View style={styles.prescription}>
          <Text style={styles.prescriptionLabel}>IN YOUR WORKOUT</Text>
          <Text style={styles.prescriptionValue}>
            {exercisePrescription(prescription)}
          </Text>
        </View>
      ) : null}

      <View style={styles.metaGrid}>
        {[
          { label: "Muscle group", value: exercise.MuscleGroup },
          { label: "Equipment", value: exercise.Equipment },
          {
            label: "Difficulty",
            value: exercise.Difficulty ? readable(exercise.Difficulty) : "",
          },
        ]
          .filter((item) => item.value)
          .map((item) => (
            <View key={item.label} style={styles.detail}>
              <Text style={layout.label}>{item.label}</Text>
              <Text style={layout.value}>{item.value}</Text>
            </View>
          ))}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={layout.sectionTitle}>
          Video demonstration
        </Text>
        {videoURL ? (
          <>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Watch ${exercise.Name} video`}
              accessibilityState={{ disabled: opening, busy: opening }}
              disabled={opening}
              onPress={watchVideo}
              style={({ pressed }) => [
                layout.button,
                (pressed || opening) && layout.pressed,
              ]}
            >
              {opening ? <ActivityIndicator color={colors.surface} /> : null}
              <Text style={layout.buttonText}>
                {opening ? "Opening video…" : "Watch exercise video"}
              </Text>
            </Pressable>
            <Text style={layout.label}>Or copy the link:</Text>
            <Text selectable style={styles.videoLink}>
              {videoURL}
            </Text>
          </>
        ) : (
          <Text style={layout.description}>
            A video isn't available for this exercise yet.
          </Text>
        )}
        {videoError ? (
          <Text accessibilityRole="alert" style={layout.error}>
            The video couldn't be opened. You can copy the link below and try it
            in your browser.
          </Text>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={layout.sectionTitle}>
          How to do it
        </Text>
        <Text selectable style={layout.description}>
          {exercise.Instructions.trim() ||
            "Instructions aren't available for this exercise yet."}
        </Text>
      </View>
    </>
  );
}
