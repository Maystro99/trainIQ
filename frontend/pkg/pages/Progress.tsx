import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { APIError } from "../api/general";
import { fetchProgress } from "../api/progress";
import ActionButton from "../components/ActionButton";
import Icon from "../components/Icon";
import Screen from "../components/Screen";
import WeightCheckIn from "../components/WeightCheckIn";
import WeightTrend from "../components/WeightTrend";
import ActivityHistory from "../components/ActivityHistory";
import type { ActivityKind } from "../global/activity";
import { goalProgress, readable, weightLabel, weekDates } from "../global/home";
import { replacePage } from "../global/navigation";
import {
  dailyWeights,
  latestWeight,
  periodWeights,
  periodWorkouts,
  progressDate,
  progressRanges,
  workoutWeek,
  workoutHistory,
  type ProgressData,
  type ProgressRange,
} from "../global/progress";
import { weekdays } from "../global/plan";
import styles from "../css/Progress";
import layout from "../css/Layout";
import { colors } from "../css/theme";

export default function Progress() {
  const [range, setRange] = useState<ProgressRange>(30);
  const [data, setData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [history, setHistory] = useState<"weights" | "workouts">("weights");
  const [showWeight, setShowWeight] = useState(false);
  const [message, setMessage] = useState("");
  const [activity, setActivity] = useState<{
    kind: ActivityKind;
    id?: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    fetchProgress(range)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof APIError && error.status === 401)
          replacePage("Login");
        else if (error instanceof APIError && error.status === 404)
          replacePage("CreateProfile");
        else setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range, attempt]);

  const current = data?.range === range ? data : null;
  const now = new Date();
  const latest = current?.weights ? latestWeight(current.weights, now) : null;
  const weight =
    current && current.weights !== null
      ? (latest?.Weight ?? current.profile.weight)
      : null;
  const goal =
    current && weight !== null
      ? goalProgress(
          current.profile.weight,
          weight,
          current.profile.target_weight,
        )
      : null;
  const weights = current?.weights
    ? periodWeights(current.weights, range, now)
    : [];
  const workouts = current?.workouts
    ? periodWorkouts(current.workouts, range, now)
    : [];
  const savedWorkouts = current?.workouts
    ? workoutHistory(current.workouts, range, now)
    : [];
  const week = workoutWeek(workouts, now);
  const weeklyCount = workouts.filter(
    (log) => log.CompletedDate.slice(0, 10) >= weekDates(now)[0],
  ).length;
  const minutes = workouts.reduce((sum, log) => sum + log.DurationMinutes, 0);
  const historyCount =
    history === "weights" ? weights.length : savedWorkouts.length;
  const historyRows = 3;
  const historyUnavailable = current?.[history] === null;
  const reload = () => {
    if (!loading) setAttempt((value) => value + 1);
  };

  return (
    <Screen
      active="Progress"
      refreshControl={
        <RefreshControl
          refreshing={loading && !!current}
          onRefresh={reload}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name="progress" />
        </View>
        <View style={styles.headerCopy}>
          <Text accessibilityRole="header" style={layout.title}>
            Your progress
          </Text>
        </View>
      </View>

      <View
        style={styles.range}
        accessibilityRole="tablist"
        accessibilityLabel="Progress date range"
      >
        {progressRanges.map((days) => (
          <Pressable
            key={days}
            accessibilityRole="tab"
            accessibilityLabel={`Last ${days} days`}
            accessibilityState={{ selected: range === days }}
            onPress={() => {
              setRange(days);
              setMessage("");
            }}
            style={({ pressed }) => [
              styles.rangeButton,
              range === days && styles.rangeActive,
              pressed && layout.pressed,
            ]}
          >
            <Text
              style={[styles.rangeText, range === days && styles.selectedText]}
            >
              {days} days
            </Text>
          </Pressable>
        ))}
      </View>

      {loading && !current ? (
        <View style={layout.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text accessibilityLiveRegion="polite" style={layout.description}>
            Loading your progress…
          </Text>
        </View>
      ) : null}
      {failed || current?.incomplete ? (
        <View style={styles.banner}>
          <Text accessibilityRole="alert" style={layout.description}>
            {current
              ? "Some progress data couldn't be refreshed. Available records are shown below."
              : "Your progress couldn't be loaded. Check your connection and try again."}
          </Text>
          <ActionButton
            title="Try again"
            onPress={reload}
            busy={loading}
            secondary
          />
        </View>
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.success}>
          {message}
        </Text>
      ) : null}

      {current ? (
        <>
          <View style={styles.hero}>
            <View style={layout.heading}>
              <Text style={styles.heroValue}>
                {weight !== null ? weightLabel(weight) : "—"}
                <Text style={styles.heroUnit}> kg</Text>
              </Text>
              <Text style={styles.heroText}>
                {current.weights === null
                  ? "Weight check-ins unavailable"
                  : latest
                    ? `Latest check-in · ${progressDate(latest.LogDate)}`
                    : "Your starting profile weight"}
              </Text>
            </View>
            <View style={styles.heroRow}>
              <Text style={styles.heroGoal}>
                {goal
                  ? `${goal.percent}% of your goal`
                  : "Progress unavailable"}
              </Text>
              <Text style={styles.heroText}>
                {goal
                  ? goal.remaining === 0
                    ? "Target reached"
                    : `${weightLabel(goal.remaining)} kg to your target`
                  : ""}
              </Text>
            </View>
            {goal ? (
              <View
                style={styles.track}
                accessibilityRole="progressbar"
                accessibilityLabel="Weight goal progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={goal.percent}
                accessibilityValue={{ min: 0, max: 100, now: goal.percent }}
              >
                <View style={[styles.fill, { width: `${goal.percent}%` }]} />
              </View>
            ) : null}
            <View style={styles.heroRow}>
              <Text style={styles.heroText}>
                Start {weightLabel(current.profile.weight)} kg
              </Text>
              <Text style={styles.heroText}>
                Target {weightLabel(current.profile.target_weight)} kg
              </Text>
            </View>
          </View>

          <View style={styles.section}>
            <View style={layout.row}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                Weight trend
              </Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{range} DAYS</Text>
              </View>
            </View>
            <View style={layout.card}>
              {current.weights !== null ? (
                <WeightTrend
                  key={range}
                  points={dailyWeights(current.weights, range, now)}
                  target={current.profile.target_weight}
                />
              ) : (
                <Text style={layout.description}>
                  Your weight history couldn't be loaded. Pull down to try
                  again.
                </Text>
              )}
              <ActionButton
                title="Log weight"
                onPress={() => setShowWeight(true)}
              />
            </View>
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Icon name="workout" />
              <Text style={styles.statValue}>
                {current.workouts !== null ? workouts.length : "—"}
              </Text>
              <Text style={styles.statLabel}>Workouts · last {range} days</Text>
            </View>
            <View style={styles.stat}>
              <Icon name="progress" />
              <Text style={styles.statValue}>
                {current.workouts !== null ? minutes.toLocaleString() : "—"}
              </Text>
              <Text style={styles.statLabel}>
                Training minutes · last {range} days
              </Text>
            </View>
          </View>

          <View style={layout.card}>
            <View style={layout.row}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                This week
              </Text>
              <Text style={styles.badgeText}>
                {current.workouts !== null
                  ? `${weeklyCount}${current.profile.training_days > 0 ? ` / ${current.profile.training_days}` : ""} completed`
                  : "Unavailable"}
              </Text>
            </View>
            <View style={styles.week}>
              {week.map((day, index) => (
                <View
                  key={day.date}
                  accessibilityLabel={`${weekdays[index]}, ${current.workouts === null ? "logs unavailable" : day.completed ? "workout completed" : day.future ? "upcoming" : "no completed workout"}`}
                  style={[
                    styles.weekDay,
                    day.today && styles.today,
                    day.completed && styles.completed,
                    day.future && styles.future,
                  ]}
                >
                  <Text style={styles.caption}>
                    {weekdays[index].slice(0, 1)}
                  </Text>
                  <Text
                    style={[
                      styles.weekText,
                      day.completed && styles.completedText,
                    ]}
                  >
                    {current.workouts === null
                      ? "—"
                      : day.completed
                        ? "✓"
                        : Number(day.date.slice(-2))}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.caption}>
              {current.profile.training_days === 0
                ? "No weekly training target is set. Every completed workout still counts."
                : "One completion per workout and date. Keep showing up at your own pace."}
            </Text>
          </View>

          <View style={layout.card}>
            <View style={layout.row}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                Your recent history
              </Text>
              {historyCount > 0 ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {historyCount}{" "}
                    {history === "weights" ? "CHECK-INS" : "WORKOUTS"}
                  </Text>
                </View>
              ) : null}
            </View>
            <View
              style={styles.historyTabs}
              accessibilityRole="tablist"
              accessibilityLabel="Progress history"
            >
              {(["weights", "workouts"] as const).map((tab) => (
                <Pressable
                  key={tab}
                  accessibilityRole="tab"
                  accessibilityLabel={
                    tab === "weights"
                      ? "Weight check-ins"
                      : "Completed workouts"
                  }
                  accessibilityState={{ selected: history === tab }}
                  onPress={() => {
                    setHistory(tab);
                  }}
                  style={[
                    styles.historyTab,
                    history === tab && styles.activeHistory,
                  ]}
                >
                  <Text
                    style={[
                      styles.historyTabText,
                      history === tab && styles.activeHistoryText,
                    ]}
                  >
                    {tab === "weights" ? "Weight check-ins" : "Workouts"}
                  </Text>
                </Pressable>
              ))}
            </View>
            {historyUnavailable ? (
              <Text style={layout.description}>
                This history couldn't be loaded. Pull down to try again.
              </Text>
            ) : historyCount === 0 ? (
              <View style={styles.historyEmpty}>
                <Text style={layout.value}>
                  {history === "weights"
                    ? "A little check-in goes a long way."
                    : "Your next workout is a fresh start."}
                </Text>
                <Text style={layout.description}>
                  No{" "}
                  {history === "weights"
                    ? "weight check-ins"
                    : "completed workouts"}{" "}
                  recorded in the last {range} days.
                </Text>
                <ActionButton
                  title={
                    history === "weights"
                      ? "Log your first check-in"
                      : "View your plan"
                  }
                  onPress={() =>
                    history === "weights"
                      ? setShowWeight(true)
                      : replacePage("Plan")
                  }
                  secondary
                />
              </View>
            ) : (
              <View style={styles.historyList}>
                {history === "weights"
                  ? weights.slice(0, historyRows).map((log, index) => {
                      const change = weightChange(
                        log.Weight,
                        weights[index + 1]?.Weight,
                        current.profile.target_weight,
                      );
                      return (
                        <Pressable
                          key={log.ID}
                          accessibilityRole="button"
                          accessibilityLabel={`Open weight check-in from ${progressDate(log.LogDate)}`}
                          onPress={() =>
                            setActivity({ kind: "weights", id: log.ID })
                          }
                          style={styles.historyRow}
                        >
                          <View style={styles.historyIcon}>
                            <Icon name="weight" />
                          </View>
                          <View style={styles.historyCopy}>
                            <Text style={layout.value}>
                              {progressDate(log.LogDate)}
                            </Text>
                            {log.Note ? (
                              <Text numberOfLines={1} style={styles.caption}>
                                {log.Note}
                              </Text>
                            ) : null}
                          </View>
                          <View style={styles.historyEnd}>
                            <Text style={styles.historyValue}>
                              {weightLabel(log.Weight)} kg
                            </Text>
                            {change ? (
                              <Text
                                accessibilityLabel={change.label}
                                style={[styles.delta, { color: change.color }]}
                              >
                                {change.text}
                              </Text>
                            ) : null}
                          </View>
                        </Pressable>
                      );
                    })
                  : savedWorkouts.slice(0, historyRows).map((log) => {
                      const day = current.days?.find(
                        (day) => day.ID === log.WorkoutDayID,
                      );
                      return (
                        <Pressable
                          key={log.ID}
                          accessibilityRole="button"
                          accessibilityLabel={`Open workout session from ${progressDate(log.CompletedDate)}`}
                          onPress={() =>
                            setActivity({ kind: "workouts", id: log.ID })
                          }
                          style={styles.historyRow}
                        >
                          <View style={styles.historyIcon}>
                            <Icon name="workout" />
                          </View>
                          <View style={styles.historyCopy}>
                            <Text style={layout.value}>
                              {day
                                ? `${readable(day.FocusArea)} workout`
                                : "Workout completed"}
                            </Text>
                            <Text style={styles.caption}>
                              {progressDate(log.CompletedDate)}
                            </Text>
                            {log.Note ? (
                              <Text numberOfLines={1} style={styles.caption}>
                                {log.Note}
                              </Text>
                            ) : null}
                          </View>
                          <Text style={styles.historyValue}>
                            {log.DurationMinutes} min
                          </Text>
                        </Pressable>
                      );
                    })}
              </View>
            )}
            <ActionButton
              title="View all activity history"
              onPress={() => setActivity({ kind: history })}
              secondary
            />
          </View>
          <Text style={styles.footer}>
            Your progress, at your pace. Dates follow UTC to match your activity
            logs.
          </Text>
        </>
      ) : null}
      {showWeight ? (
        <WeightCheckIn
          defaultNote="Progress check-in"
          onClose={() => setShowWeight(false)}
          onSaved={() => {
            setShowWeight(false);
            setMessage("Weight check-in saved.");
            setAttempt((value) => value + 1);
          }}
        />
      ) : null}
      {activity ? (
        <ActivityHistory
          initialKind={activity.kind}
          initialId={activity.id}
          onClose={() => setActivity(null)}
        />
      ) : null}
    </Screen>
  );
}

// Arrow + change since the previous check-in. Green means moving toward the
// target weight, amber away from it, grey when there is no target to compare.
function weightChange(
  now: number,
  before: number | undefined,
  target?: number,
) {
  if (before === undefined) return null;
  const diff = Math.round((now - before) * 100) / 100;
  if (diff === 0)
    return {
      text: "— no change",
      label: "No change since the previous check-in",
      color: colors.muted,
    };
  const toward =
    typeof target === "number" && target > 0
      ? Math.abs(now - target) < Math.abs(before - target)
      : null;
  const amount = `${weightLabel(Math.abs(diff))} kg`;
  return {
    text: `${diff < 0 ? "▼" : "▲"} ${amount}`,
    label: `${diff < 0 ? "Down" : "Up"} ${amount} since the previous check-in`,
    color: toward === null ? colors.muted : toward ? colors.success : "#b45309",
  };
}
