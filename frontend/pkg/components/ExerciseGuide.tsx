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
import guide from "../css/ExerciseGuide";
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

  const tags = [
    exercise.MuscleGroup,
    exercise.ExerciseType ? readable(exercise.ExerciseType) : "",
    exercise.Difficulty ? readable(exercise.Difficulty) : "",
  ].filter(Boolean);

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

      {videoURL ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Watch ${exercise.Name} video`}
          accessibilityState={{ disabled: opening, busy: opening }}
          disabled={opening}
          onPress={watchVideo}
          style={({ pressed }) => [
            guide.banner,
            (pressed || opening) && layout.pressed,
          ]}
        >
          <Text accessibilityRole="header" style={guide.bannerLabel}>
            Video demonstration
          </Text>
          <View style={guide.playWrap}>
            <View style={guide.playCircle}>
              {opening ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={guide.playMark}>▶</Text>
              )}
            </View>
            <Text style={guide.playText}>
              {opening ? "Opening video…" : "Watch exercise video"}
            </Text>
          </View>
          <View />
        </Pressable>
      ) : (
        <View style={[guide.banner, guide.bannerOff]}>
          <Text
            accessibilityRole="header"
            style={[guide.bannerLabel, guide.bannerLabelOff]}
          >
            Video demonstration
          </Text>
          <Text style={guide.offText}>
            A video isn't available for this exercise yet.
          </Text>
        </View>
      )}
      {videoURL ? (
        <View style={guide.section}>
          <Text style={guide.link}>Or copy the link:</Text>
          <Text selectable style={[styles.videoLink, guide.link]}>
            {videoURL}
          </Text>
        </View>
      ) : null}
      {videoError ? (
        <Text accessibilityRole="alert" style={layout.error}>
          The video couldn't be opened. You can copy the link below and try it
          in your browser.
        </Text>
      ) : null}

      {tags.length ? (
        <View style={guide.tags}>
          {tags.map((tag) => (
            <View key={tag} style={guide.tag}>
              <Text style={guide.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={guide.card}>
        {exercise.Equipment ? (
          <>
            <View style={guide.equipmentRow}>
              <View accessibilityElementsHidden style={guide.dumbbell}>
                <View style={guide.dbPlateSmall} />
                <View style={guide.dbPlateBig} />
                <View style={guide.dbBar} />
                <View style={guide.dbPlateBig} />
                <View style={guide.dbPlateSmall} />
              </View>
              <View style={guide.equipmentCopy}>
                <Text style={guide.sectionLabel}>Equipment</Text>
                <Text style={guide.fact}>{exercise.Equipment}</Text>
              </View>
            </View>
            <View style={guide.hairline} />
          </>
        ) : null}
        <View style={guide.section}>
          <Text accessibilityRole="header" style={guide.sectionLabel}>
            How to do it
          </Text>
          <Text selectable style={guide.instructions}>
            {exercise.Instructions.trim() ||
              "Instructions aren't available for this exercise yet."}
          </Text>
        </View>
      </View>
    </>
  );
}
