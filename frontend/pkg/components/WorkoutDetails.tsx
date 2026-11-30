import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { fetchWorkoutExercises } from "../api/home";
import { APIError } from "../api/general";
import { replacePage } from "../global/navigation";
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
import ActionButton from "./ActionButton";
import WorkoutLogForm from "./WorkoutLogForm";
import ActivityHistoryList from "./ActivityHistoryList";
import WorkoutSession from "./WorkoutSession";

export default function WorkoutDetails({
  day,
  onClose,
  onChanged,
}: {
  day: WorkoutDay;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const [exercises, setExercises] = useState<ExerciseDetails[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<ExerciseDetails | null>(null);
  const [activity, setActivity] = useState<"record" | "history" | null>(null);
  const [session, setSession] = useState<number | null>(null);
  const [sessionView, setSessionView] = useState<"session" | "library">(
    "session",
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let active = true;
    setError(false);
    setExercises(null);
    setSelected(null);
    fetchWorkoutExercises(day.ID)
      .then((result) => {
        if (active) setExercises(result);
      })
      .catch((reason) => {
        if (!active) return;
        if (reason instanceof APIError && reason.status === 401)
          replacePage("Login");
        else setError(true);
      });
    return () => {
      active = false;
    };
  }, [day.ID, attempt]);

  return (
    <Sheet
      title={selected ? selected.Name : `${readable(day.FocusArea)} workout`}
      contentKey={
        selected?.ID ??
        (session ? `${session}:${sessionView}` : (activity ?? "workout"))
      }
      busy={busy}
      onClose={onClose}
      footer={
        !selected && !activity && !session ? (
          <ActionButton
            title="Log completed workout"
            onPress={() => setActivity("record")}
          />
        ) : undefined
      }
      headerContent={
        selected || activity ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              session ? "Back to workout history" : "Back to workout exercises"
            }
            disabled={busy}
            onPress={() => {
              if (session) setSession(null);
              else {
                setSelected(null);
                setActivity(null);
                setSaved(false);
              }
            }}
            style={({ pressed }) => [styles.back, pressed && layout.pressed]}
          >
            <Text style={layout.link}>
              {session ? "‹ Back to workout history" : "‹ Back to workout"}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.headerRow}>
            <Text style={[layout.description, styles.headerText]}>
              {day.DayName} · Your scheduled exercises
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View this workout's history"
              onPress={() => setActivity("history")}
              style={({ pressed }) => [
                styles.historyLink,
                pressed && layout.pressed,
              ]}
            >
              <Text style={layout.link}>History</Text>
            </Pressable>
          </View>
        )
      }
    >
      {session ? (
        <WorkoutSession
          id={session}
          onBusy={setBusy}
          onViewChange={setSessionView}
        />
      ) : activity === "record" ? (
        <WorkoutLogForm
          day={day}
          onBusy={setBusy}
          onSaved={() => {
            setSaved(true);
            setActivity("history");
            onChanged?.();
          }}
        />
      ) : activity === "history" ? (
        <>
          {saved ? (
            <Text accessibilityLiveRegion="polite" style={styles.success}>
              Workout saved. Open its session below to record your exercise
              sets.
            </Text>
          ) : null}
          <ActivityHistoryList
            kind="workouts"
            dayId={day.ID}
            onSelect={setSession}
          />
        </>
      ) : selected ? (
        <ExerciseGuide exercise={selected} prescription={selected} />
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
          {exercises?.length ? (
            <Text style={styles.sectionLabel}>
              {exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}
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
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{index + 1}</Text>
              </View>
              <View style={styles.exerciseCopy}>
                <Text style={styles.exerciseName}>{exercise.Name}</Text>
                <Text style={styles.exerciseMeta}>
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
            </Pressable>
          ))}
        </>
      )}
    </Sheet>
  );
}
