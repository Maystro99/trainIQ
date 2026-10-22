import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { fetchActivityPage } from "../api/activity";
import { fetchCatalogExercise } from "../api/exercises";
import { APIError } from "../api/general";
import {
  activityPageSize,
  type ActivityKind,
  type ActivityRecord,
  type ExerciseSet,
} from "../global/activity";
import { weightLabel, type WeightLog, type WorkoutLog } from "../global/home";
import { activityDate, activityTime } from "../global/activity";
import { replacePage } from "../global/navigation";
import ActionButton from "./ActionButton";
import styles from "../css/WorkoutDetails";
import layout from "../css/Layout";
import { colors } from "../css/theme";

type ActivityHistoryListProps = {
  kind: ActivityKind;
  dayId?: number;
  onSelect: (id: number) => void;
};

export default function ActivityHistoryList(props: ActivityHistoryListProps) {
  // A different history type/day is a new collection. Reset before rendering so
  // records from the previous tab are never read using the new tab's fields.
  return (
    <HistoryRecords key={`${props.kind}:${props.dayId ?? "all"}`} {...props} />
  );
}

function HistoryRecords({ kind, dayId, onSelect }: ActivityHistoryListProps) {
  const [rows, setRows] = useState<ActivityRecord[]>([]);
  const [names, setNames] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [more, setMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pending = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    const current = ++generation.current;
    pending.current = true;
    setLoading(true);
    setError(false);
    setRows([]);
    setNames({});
    setMore(false);
    fetchActivityPage(kind, 0, dayId)
      .then((page) => {
        if (generation.current === current) {
          setRows(page);
          setMore(page.length === activityPageSize);
        }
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
  }, [kind, dayId, attempt]);

  useEffect(() => {
    if (kind !== "sets") return;
    let active = true;
    const ids = Array.from(
      new Set((rows as ExerciseSet[]).map((row) => row.ExerciseID)),
    );
    for (const id of ids)
      void fetchCatalogExercise(id)
        .then((exercise) => {
          if (active)
            setNames((previous) => ({ ...previous, [id]: exercise.Name }));
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [kind, rows]);

  async function loadMore() {
    if (pending.current || !more || !rows.length) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    const current = generation.current;
    try {
      const page = await fetchActivityPage(
        kind,
        rows[rows.length - 1].ID,
        dayId,
      );
      if (generation.current === current) {
        setRows((previous) => [...previous, ...page]);
        setMore(page.length === activityPageSize);
      }
    } catch (reason) {
      if (generation.current !== current) return;
      if (reason instanceof APIError && reason.status === 401)
        replacePage("Login");
      else setError(true);
    } finally {
      if (generation.current === current) {
        pending.current = false;
        setLoading(false);
      }
    }
  }

  return (
    <>
      <Text style={layout.description}>
        Your saved{" "}
        {kind === "weights"
          ? "weight check-ins"
          : kind === "workouts"
            ? "workout sessions"
            : "exercise sets"}
        , newest first. Dates follow UTC.
      </Text>
      {!rows.length && loading ? (
        <ActivityIndicator
          accessibilityLabel="Loading activity history"
          color={colors.primary}
        />
      ) : null}
      {error ? (
        <View style={styles.section}>
          <Text accessibilityRole="alert" style={layout.error}>
            Your history couldn't be loaded.
          </Text>
          <ActionButton
            title="Try again"
            disabled={loading}
            onPress={() =>
              rows.length ? void loadMore() : setAttempt((value) => value + 1)
            }
            secondary
          />
        </View>
      ) : null}
      {!loading && !error && !rows.length ? (
        <Text style={layout.description}>
          No records yet. Your completed activity will appear here.
        </Text>
      ) : null}
      {rows.map((row) => {
        let title: string, detail: string, value: string;
        if (kind === "weights") {
          const log = row as WeightLog;
          title = `${weightLabel(log.Weight)} kg`;
          detail = activityDate(log.LogDate);
          value = log.Note ?? "";
        } else if (kind === "workouts") {
          const log = row as WorkoutLog;
          title = `${log.DurationMinutes} minute workout`;
          detail =
            activityDate(log.CompletedDate) + activityTime(log.TimeStamp);
          value = log.Note ?? "";
        } else {
          const log = row as ExerciseSet;
          title = names[log.ExerciseID] ?? `Exercise ${log.ExerciseID}`;
          detail = `Set ${log.SetNumber} · ${log.Reps} reps · ${log.Weight === 0 ? "Bodyweight" : `${weightLabel(log.Weight)} kg`}`;
          value = log.TimeStamp ? activityDate(log.TimeStamp) : "";
        }
        return (
          <Pressable
            key={row.ID}
            accessibilityRole="button"
            accessibilityLabel={`Open ${title}, ${detail}`}
            onPress={() => onSelect(row.ID)}
            style={({ pressed }) => [
              styles.exercise,
              pressed && layout.pressed,
            ]}
          >
            <View style={styles.exerciseHeader}>
              <View style={styles.exerciseCopy}>
                <Text style={layout.value}>{title}</Text>
                <Text style={layout.description}>{detail}</Text>
                {value ? <Text style={layout.label}>{value}</Text> : null}
              </View>
              <Text style={styles.arrow}>›</Text>
            </View>
          </Pressable>
        );
      })}
      {more ? (
        <ActionButton
          title="Load earlier records"
          onPress={loadMore}
          busy={loading}
          secondary
        />
      ) : null}
    </>
  );
}
