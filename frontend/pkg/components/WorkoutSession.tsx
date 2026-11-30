import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  fetchActivityRecord,
  fetchScheduledRows,
  fetchWorkoutSets,
  saveExerciseSet,
} from "../api/activity";
import { fetchCatalogExercise } from "../api/exercises";
import { APIError } from "../api/general";
import {
  nextSetNumber,
  positiveInteger,
  validSetWeight,
  type ExerciseSet,
} from "../global/activity";
import {
  weightLabel,
  type CatalogExercise,
  type WorkoutLog,
} from "../global/home";
import {
  activityDate,
  activityTime,
  isCardio,
  setSummary,
} from "../global/activity";
import { replacePage } from "../global/navigation";
import ActionButton from "./ActionButton";
import ExerciseBrowser from "./ExerciseBrowser";
import layout from "../css/Layout";
import styles from "../css/WorkoutDetails";
import ws from "../css/WorkoutSession";
import { colors } from "../css/theme";

export default function WorkoutSession({
  id,
  onBusy,
  onViewChange,
}: {
  id: number;
  onBusy?: (busy: boolean) => void;
  onViewChange?: (view: "session" | "library") => void;
}) {
  const [workout, setWorkout] = useState<WorkoutLog | null>(null);
  const [sets, setSets] = useState<ExerciseSet[]>([]);
  const [exercises, setExercises] = useState<CatalogExercise[]>([]);
  const [selected, setSelected] = useState<CatalogExercise | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [browse, setBrowse] = useState(false);
  const [setNumber, setSetNumber] = useState("1");
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("0");
  const [minutes, setMinutes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pending = useRef(false);
  useEffect(() => {
    onViewChange?.(browse ? "library" : "session");
  }, [browse, onViewChange]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    (async () => {
      const record = await fetchActivityRecord("workouts", id);
      const recorded = await fetchWorkoutSets(id);
      if (!active) return;
      setWorkout(record);
      setSets(recorded);
      let scheduled: Awaited<ReturnType<typeof fetchScheduledRows>> = [];
      try {
        scheduled = await fetchScheduledRows(record.WorkoutDayID);
      } catch (reason) {
        if (reason instanceof APIError && reason.status === 401) throw reason;
      }
      const ids = Array.from(
        new Set([
          ...recorded.map((set) => set.ExerciseID),
          ...scheduled.map((row) => row.ExerciseID),
        ]),
      );
      const results = await Promise.allSettled(ids.map(fetchCatalogExercise));
      const catalog = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      for (const result of results)
        if (
          result.status === "rejected" &&
          result.reason instanceof APIError &&
          result.reason.status === 401
        )
          throw result.reason;
      if (!active) return;
      setExercises(catalog);
      setSelected(null);
      setSetNumber("1");
    })()
      .catch((reason) => {
        if (!active) return;
        if (reason instanceof APIError && reason.status === 401)
          replacePage("Login");
        else setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);

  function choose(exercise: CatalogExercise) {
    if (selected?.ID !== exercise.ID) {
      setReps("");
      setWeight("0");
      setMinutes("");
    }
    setSelected(exercise);
    setSetNumber(String(nextSetNumber(sets, exercise.ID)));
    setError("");
    setMessage("");
    setBrowse(false);
    setExercises((previous) =>
      previous.some((item) => item.ID === exercise.ID)
        ? previous
        : [...previous, exercise],
    );
  }

  async function save() {
    if (pending.current || !selected) return;
    const cardio = isCardio(selected);
    if (cardio) {
      if (!positiveInteger(setNumber) || !positiveInteger(minutes)) {
        setError("Enter positive whole numbers for set and minutes.");
        return;
      }
    } else if (
      !positiveInteger(setNumber) ||
      !positiveInteger(reps) ||
      !validSetWeight(weight)
    ) {
      setError(
        "Enter positive whole numbers for set and reps, and a weight from 0 to 9,999.99 kg with up to 2 decimal places.",
      );
      return;
    }
    pending.current = true;
    setSaving(true);
    onBusy?.(true);
    setError("");
    setMessage("");
    let accepted = false;
    try {
      await saveExerciseSet(
        id,
        selected.ID,
        Number(setNumber),
        cardio ? 0 : Number(reps),
        cardio ? 0 : Number(weight),
        cardio ? Number(minutes) : 0,
      );
      accepted = true;
      setMessage("Exercise set saved.");
      const saved = await fetchWorkoutSets(id);
      setSets(saved);
      setSetNumber(String(nextSetNumber(saved, selected.ID)));
      setReps("");
      setMinutes("");
    } catch (reason) {
      if (reason instanceof APIError && reason.status === 401)
        replacePage("Login");
      else if (accepted)
        setError(
          "The set was saved, but the recorded sets couldn't be refreshed. Reload the session to see it.",
        );
      else
        setError(
          reason instanceof APIError && reason.status === 409
            ? "This set number already has different values. Choose another set number; saved sets cannot be overwritten."
            : reason instanceof APIError &&
                [400, 403, 404, 413, 429].includes(reason.status)
              ? "The set wasn't saved. Check the exercise and values, then try again. If you've made many requests, wait a moment first."
              : "The set couldn't be confirmed. Reload the session before saving it again.",
        );
    } finally {
      pending.current = false;
      setSaving(false);
      onBusy?.(false);
    }
  }

  if (browse)
    return (
      <>
        <ActionButton
          title="Back to the session"
          onPress={() => setBrowse(false)}
          secondary
        />
        <ExerciseBrowser onSelect={choose} />
      </>
    );
  return (
    <>
      {loading ? (
        <ActivityIndicator
          accessibilityLabel="Loading workout session"
          color={colors.primary}
        />
      ) : null}
      {failed ? (
        <View style={styles.section}>
          <Text accessibilityRole="alert" style={layout.error}>
            This workout session couldn't be loaded.
          </Text>
          <ActionButton
            title="Try again"
            onPress={() => setAttempt((value) => value + 1)}
            secondary
          />
        </View>
      ) : null}
      {workout && !loading && !failed ? (
        <>
          <View style={ws.hero}>
            <Text style={ws.heroLabel}>COMPLETED WORKOUT</Text>
            <Text style={ws.heroValue}>
              {workout.DurationMinutes}
              <Text style={ws.heroUnit}> minutes</Text>
            </Text>
            <Text style={ws.heroDate}>
              {activityDate(workout.CompletedDate)}
              {activityTime(workout.TimeStamp)}
            </Text>
            {sets.length ? (
              <View style={ws.statRow}>
                <View style={ws.stat}>
                  <Text style={ws.statText}>
                    {new Set(sets.map((set) => set.ExerciseID)).size} exercises
                  </Text>
                </View>
                <View style={ws.stat}>
                  <Text style={ws.statText}>{sets.length} sets</Text>
                </View>
              </View>
            ) : null}
            {workout.Note ? (
              <Text style={ws.heroNote}>{workout.Note}</Text>
            ) : null}
          </View>

          <Text accessibilityRole="header" style={ws.heading}>
            Recorded exercise sets
          </Text>
          {!sets.length ? (
            <View style={ws.empty}>
              <Text style={layout.description}>
                No sets recorded for this session yet.
              </Text>
            </View>
          ) : null}
          {Array.from(new Set(sets.map((set) => set.ExerciseID))).map(
            (exerciseId) => (
              <View key={exerciseId} style={ws.exerciseCard}>
                <Text style={ws.exerciseName}>
                  {exercises.find((exercise) => exercise.ID === exerciseId)
                    ?.Name ?? `Exercise ${exerciseId}`}
                </Text>
                {sets
                  .filter((set) => set.ExerciseID === exerciseId)
                  .map((set) => (
                    <View key={set.ID} style={ws.setRow}>
                      <View style={ws.setCopy}>
                        <View style={ws.setNum}>
                          <Text style={ws.setNumText}>{set.SetNumber}</Text>
                        </View>
                        <Text style={ws.setText}>
                          {set.DurationMinutes
                            ? `Set ${set.SetNumber} · ${set.DurationMinutes} min`
                            : `Set ${set.SetNumber} · ${set.Reps} reps`}
                        </Text>
                      </View>
                      {set.DurationMinutes ? null : (
                        <Text style={ws.weightPill}>
                          {set.Weight === 0
                            ? "Bodyweight"
                            : `${weightLabel(set.Weight)} kg`}
                        </Text>
                      )}
                    </View>
                  ))}
              </View>
            ),
          )}

          <View style={ws.form}>
            <Text accessibilityRole="header" style={ws.heading}>
              Add an exercise set
            </Text>
            <Text style={ws.hint}>
              Pick an exercise and log what you did. Use 0 kg for bodyweight;
              cardio is logged in minutes. Saved sets can't be edited.
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={ws.chipsContent}
            >
              {exercises.map((exercise) => (
                <Pressable
                  key={exercise.ID}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: selected?.ID === exercise.ID,
                    disabled: saving,
                  }}
                  disabled={saving}
                  onPress={() => choose(exercise)}
                  style={[
                    ws.chip,
                    selected?.ID === exercise.ID && ws.chipSelected,
                  ]}
                >
                  <Text
                    style={[
                      ws.chipText,
                      selected?.ID === exercise.ID && ws.chipSelectedText,
                    ]}
                  >
                    {exercise.Name}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose from the exercise library"
                disabled={saving}
                onPress={() => setBrowse(true)}
                style={[ws.chip, ws.chipLibrary]}
              >
                <Text style={ws.chipLibraryText}>
                  + Choose from the exercise library
                </Text>
              </Pressable>
            </ScrollView>
            {selected ? (
              <>
                <Text style={ws.selectedName}>{selected.Name}</Text>
                <View style={styles.fields}>
                  {[
                    {
                      label: "Set number",
                      value: setNumber,
                      set: setSetNumber,
                      decimal: false,
                    },
                    ...(isCardio(selected)
                      ? [
                          {
                            label: "Minutes",
                            value: minutes,
                            set: setMinutes,
                            decimal: false,
                          },
                        ]
                      : [
                          {
                            label: "Reps",
                            value: reps,
                            set: setReps,
                            decimal: false,
                          },
                          {
                            label: "Weight (kg)",
                            value: weight,
                            set: setWeight,
                            decimal: true,
                          },
                        ]),
                  ].map((field) => (
                    <View key={field.label} style={styles.field}>
                      <Text style={layout.label}>{field.label}</Text>
                      <TextInput
                        accessibilityLabel={field.label}
                        value={field.value}
                        onChangeText={field.set}
                        keyboardType={
                          field.decimal ? "decimal-pad" : "number-pad"
                        }
                        editable={!saving}
                        style={styles.input}
                      />
                    </View>
                  ))}
                </View>
                <ActionButton
                  title="Save exercise set"
                  onPress={save}
                  busy={saving}
                />
              </>
            ) : null}
            {message ? (
              <Text accessibilityLiveRegion="polite" style={styles.success}>
                {message}
              </Text>
            ) : null}
            {error ? (
              <>
                <Text accessibilityRole="alert" style={layout.error}>
                  {error}
                </Text>
                <ActionButton
                  title="Reload session"
                  onPress={() => setAttempt((value) => value + 1)}
                  disabled={saving}
                  secondary
                />
              </>
            ) : null}
          </View>
        </>
      ) : null}
    </>
  );
}
