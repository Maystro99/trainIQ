import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { fetchActivityRecord } from "../api/activity";
import { fetchCatalogExercise } from "../api/exercises";
import { APIError } from "../api/general";
import type { ActivityKind, ExerciseSet } from "../global/activity";
import {
  weightLabel,
  type CatalogExercise,
  type WeightLog,
} from "../global/home";
import { activityDate, activityTime } from "../global/activity";
import { replacePage } from "../global/navigation";
import ActionButton from "./ActionButton";
import ActivityHistoryList from "./ActivityHistoryList";
import Sheet from "./Sheet";
import WorkoutSession from "./WorkoutSession";
import styles from "../css/WorkoutDetails";
import layout from "../css/Layout";
import { colors } from "../css/theme";

function RecordDetails({
  kind,
  id,
  onWorkout,
}: {
  kind: "weights" | "sets";
  id: number;
  onWorkout: (id: number) => void;
}) {
  const [record, setRecord] = useState<WeightLog | ExerciseSet | null>(null);
  const [exercise, setExercise] = useState<CatalogExercise | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setRecord(null);
    setExercise(null);
    setFailed(false);
    (async () => {
      if (kind === "weights") {
        const result = await fetchActivityRecord("weights", id);
        if (active) setRecord(result);
      } else {
        const result = await fetchActivityRecord("sets", id);
        const info = await fetchCatalogExercise(result.ExerciseID).catch(
          (reason) => {
            if (reason instanceof APIError && reason.status === 401)
              throw reason;
            return null;
          },
        );
        if (active) {
          setRecord(result);
          setExercise(info);
        }
      }
    })().catch((reason) => {
      if (!active) return;
      if (reason instanceof APIError && reason.status === 401)
        replacePage("Login");
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [kind, id, attempt]);

  if (failed)
    return (
      <>
        <Text accessibilityRole="alert" style={layout.error}>
          This record couldn't be loaded.
        </Text>
        <ActionButton
          title="Try again"
          onPress={() => setAttempt((value) => value + 1)}
          secondary
        />
      </>
    );
  if (!record)
    return (
      <ActivityIndicator
        accessibilityLabel="Loading activity record"
        color={colors.primary}
      />
    );
  if (kind === "weights") {
    const log = record as WeightLog;
    return (
      <>
        <Text style={layout.value}>{weightLabel(log.Weight)} kg</Text>
        <Text style={layout.description}>
          {activityDate(log.LogDate)}
          {activityTime(log.TimeStamp)}
        </Text>
        <Text style={layout.label}>Your note</Text>
        <Text selectable style={layout.description}>
          {log.Note || "No note added."}
        </Text>
      </>
    );
  }
  const set = record as ExerciseSet;
  return (
    <>
      <Text accessibilityRole="header" style={layout.sectionTitle}>
        {exercise?.Name ?? `Exercise ${set.ExerciseID}`}
      </Text>
      <Text style={layout.description}>
        Set {set.SetNumber} · {set.Reps} reps ·{" "}
        {set.Weight === 0 ? "Bodyweight" : `${weightLabel(set.Weight)} kg`}
      </Text>
      {set.TimeStamp ? (
        <Text style={layout.label}>{activityDate(set.TimeStamp)}</Text>
      ) : null}
      <ActionButton
        title="Open workout session"
        onPress={() => onWorkout(set.WorkoutLogID)}
      />
    </>
  );
}

export default function ActivityHistory({
  initialKind = "weights",
  initialId,
  onClose,
}: {
  initialKind?: ActivityKind;
  initialId?: number;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<ActivityKind>(initialKind);
  const [selected, setSelected] = useState<{
    kind: ActivityKind;
    id: number;
  } | null>(initialId ? { kind: initialKind, id: initialId } : null);
  const [busy, setBusy] = useState(false);
  const [sessionView, setSessionView] = useState<"session" | "library">(
    "session",
  );
  return (
    <Sheet
      fixedHeight
      title={
        selected
          ? selected.kind === "workouts"
            ? "Workout session"
            : selected.kind === "sets"
              ? "Exercise set"
              : "Weight check-in"
          : "Your activity history"
      }
      busy={busy}
      contentKey={
        selected ? `${selected.kind}:${selected.id}:${sessionView}` : kind
      }
      onClose={onClose}
      headerContent={
        selected ? (
          <ActionButton
            title="Back to history"
            onPress={() => setSelected(null)}
            disabled={busy}
            secondary
          />
        ) : (
          <View style={[styles.chips, { flexWrap: "wrap" }]}>
            {(["weights", "workouts", "sets"] as const).map((tab) => (
              <Pressable
                key={tab}
                accessibilityRole="button"
                accessibilityState={{ selected: tab === kind }}
                onPress={() => setKind(tab)}
                style={[
                  styles.chip,
                  { flexShrink: 1 },
                  tab === kind && styles.chipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    tab === kind && styles.chipSelectedText,
                  ]}
                >
                  {tab === "weights"
                    ? "Weights"
                    : tab === "workouts"
                      ? "Workouts"
                      : "Exercise sets"}
                </Text>
              </Pressable>
            ))}
          </View>
        )
      }
    >
      {selected ? (
        selected.kind === "workouts" ? (
          <WorkoutSession
            key={selected.id}
            id={selected.id}
            onBusy={setBusy}
            onViewChange={setSessionView}
          />
        ) : (
          <RecordDetails
            kind={selected.kind}
            id={selected.id}
            onWorkout={(id) => setSelected({ kind: "workouts", id })}
          />
        )
      ) : (
        <ActivityHistoryList
          kind={kind}
          onSelect={(id) => setSelected({ kind, id })}
        />
      )}
    </Sheet>
  );
}
