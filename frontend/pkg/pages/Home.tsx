import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { APIError } from "../api/general";
import { fetchHome, type HomeData } from "../api/home";
import { replacePage } from "../global/navigation";
import {
  dateKey,
  goalProgress,
  readable,
  weekDates,
  weeklyWorkouts,
  weightLabel,
} from "../global/home";
import Screen from "../components/Screen";
import Icon, { type IconName } from "../components/Icon";
import WeightCheckIn from "../components/WeightCheckIn";
import WorkoutDetails from "../components/WorkoutDetails";
import styles from "../css/Home";
import layout from "../css/Layout";
import { colors } from "../css/theme";

function Stat({
  icon,
  label,
  value,
  unit,
  hint,
}: {
  icon: IconName;
  label: string;
  value: string;
  unit: string;
  hint: string;
}) {
  return (
    <View style={styles.stat}>
      <View style={styles.statTop}>
        <Icon name={icon} />
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={styles.statValue}>
        {value}
        <Text style={styles.unit}> {unit}</Text>
      </Text>
      <Text style={styles.statHint}>{hint}</Text>
    </View>
  );
}

const Home = () => {
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [showWeight, setShowWeight] = useState(false);
  const [showWorkout, setShowWorkout] = useState(false);
  const [message, setMessage] = useState("");
  const mounted = useRef(false);
  const pending = useRef(false);
  const reloadRequested = useRef(false);
  const load = useCallback(async () => {
    if (pending.current) {
      reloadRequested.current = true;
      return;
    }
    pending.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const next = await fetchHome();
      if (mounted.current) setData(next);
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof APIError && error.status === 404)
        replacePage("CreateProfile");
      else if (error instanceof APIError && error.status === 401)
        replacePage("Login");
      else setFailed(true);
    } finally {
      pending.current = false;
      if (mounted.current) setLoading(false);
      if (reloadRequested.current && mounted.current) {
        reloadRequested.current = false;
        void load();
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const now = new Date();
  const todayKey = dateKey(now);
  const weekday = now.toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
  const currentPlanId = Math.max(
    0,
    ...(data?.days ?? []).map((day) => day.WorkoutPlanID),
  );
  const today = data?.days?.find(
    (day) => day.WorkoutPlanID === currentPlanId && day.DayName === weekday,
  );
  const restDay = today?.FocusArea.toLowerCase() === "rest";
  const weight = data?.weights
    ? (data.weights[0]?.Weight ?? data.profile.weight)
    : null;
  const progress =
    data && weight !== null
      ? goalProgress(data.profile.weight, weight, data.profile.target_weight)
      : null;
  const completed = data?.workouts ? weeklyWorkouts(data.workouts, now) : null;
  const completedToday =
    today &&
    data?.workouts?.some(
      (log) =>
        log.WorkoutDayID === today.ID &&
        log.CompletedDate.slice(0, 10) === todayKey,
    );

  return (
    <Screen
      active="Home"
      refreshControl={
        <RefreshControl
          refreshing={loading && !!data}
          onRefresh={load}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <View style={layout.row}>
        <View style={styles.brand}>
          <View style={styles.brandMark}>
            <Text style={styles.brandLetter}>T</Text>
          </View>
          <View>
            <Text style={styles.brandName}>TrainIQ</Text>
            <Text style={styles.date}>
              {now.toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
                timeZone: "UTC",
              })}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          onPress={() => replacePage("Profile")}
          style={({ pressed }) => [
            styles.profileButton,
            pressed && layout.pressed,
          ]}
        >
          <Icon name="profile" />
        </Pressable>
      </View>
      <View style={layout.heading}>
        <Text style={layout.eyebrow}>YOUR DAILY OVERVIEW</Text>
        <Text accessibilityRole="header" style={layout.title}>
          Let's make today count.
        </Text>
        <Text style={layout.description}>
          Your goals, your training, one day at a time.
        </Text>
      </View>

      {loading && !data ? (
        <View style={layout.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text accessibilityLiveRegion="polite" style={layout.description}>
            Loading your overview…
          </Text>
        </View>
      ) : null}
      {failed || data?.incomplete ? (
        <View style={styles.banner}>
          <Text accessibilityRole="alert" style={styles.bannerText}>
            {data
              ? "Some information couldn't be refreshed. Try again for the latest overview."
              : "Your overview couldn't be loaded. Check your connection and try again."}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading }}
            disabled={loading}
            onPress={load}
            style={layout.secondaryButton}
          >
            <Text style={layout.link}>
              {loading ? "Refreshing…" : "Try again"}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={styles.success}>
          {message}
        </Text>
      ) : null}

      {data ? (
        <>
          <View style={styles.hero}>
            <Text style={styles.heroEyebrow}>A LITTLE PROGRESS, EVERY DAY</Text>
            <Text style={styles.heroTitle}>Build a stronger you.</Text>
            <Text style={styles.heroText}>
              Stay consistent with the plan made around your goals.
            </Text>
            <Text style={styles.heroBadge}>
              {data.profile.goal === "weight_loss"
                ? "Lose weight"
                : "Gain weight"}{" "}
              · {data.profile.training_days} training{" "}
              {data.profile.training_days === 1 ? "day" : "days"} / week
            </Text>
          </View>

          <View style={styles.stats}>
            <Stat
              icon="plan"
              label="Daily calories"
              value={data.plan ? data.plan.DailyCalories.toLocaleString() : "—"}
              unit="kcal"
              hint="Your daily nutrition target"
            />
            <Stat
              icon="weight"
              label="Current weight"
              value={weight !== null ? weightLabel(weight) : "—"}
              unit="kg"
              hint={
                data.weights === null
                  ? "Weight unavailable"
                  : data.weights[0]
                    ? `Last check-in: ${data.weights[0].LogDate.slice(0, 10)}`
                    : "Your starting profile weight"
              }
            />
            <Stat
              icon="workout"
              label="Weekly workouts"
              value={completed !== null ? String(completed) : "—"}
              unit={`/ ${data.profile.training_days}`}
              hint="Sessions completed this week"
            />
          </View>

          <View style={layout.card}>
            <View style={layout.row}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                Daily nutrition
              </Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>YOUR TARGETS</Text>
              </View>
            </View>
            {data.plan ? (
              <View style={styles.macroRow}>
                {[
                  { label: "Protein", value: data.plan.Protien },
                  { label: "Carbs", value: data.plan.Carb },
                  { label: "Fats", value: data.plan.Fat },
                ].map((macro) => (
                  <View key={macro.label} style={styles.macro}>
                    <Text style={styles.statHint}>{macro.label}</Text>
                    <Text style={styles.macroValue}>
                      {Math.round(macro.value)} g
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={layout.description}>
                Your nutrition targets are unavailable. Refresh to try again.
              </Text>
            )}
          </View>

          <View style={layout.card}>
            <View style={layout.row}>
              <View style={{ flex: 1, gap: 5 }}>
                <Text accessibilityRole="header" style={layout.sectionTitle}>
                  Goal progress
                </Text>
                <Text style={styles.statHint}>
                  {progress
                    ? progress.remaining === 0
                      ? "You've reached your target weight."
                      : `${weightLabel(progress.remaining)} kg to your target`
                    : "Log data is currently unavailable."}
                </Text>
              </View>
              <Text style={styles.percent}>
                {progress ? `${progress.percent}%` : "—"}
              </Text>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Weight goal progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress?.percent}
              aria-valuetext={progress ? `${progress.percent}%` : "Unavailable"}
              accessibilityValue={
                progress
                  ? { min: 0, max: 100, now: progress.percent }
                  : { text: "Unavailable" }
              }
              style={styles.progressTrack}
            >
              <View
                style={[
                  styles.progressFill,
                  { width: `${progress?.percent ?? 0}%` },
                ]}
              />
            </View>
            <View style={styles.goalLabels}>
              {[
                { label: "Starting weight", value: data.profile.weight },
                { label: "Current", value: weight },
                { label: "Target", value: data.profile.target_weight },
              ].map((item) => (
                <View key={item.label} style={styles.goalLabel}>
                  <Text style={styles.statHint}>{item.label}</Text>
                  <Text style={layout.value}>
                    {item.value !== null
                      ? `${weightLabel(item.value)} kg`
                      : "—"}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={layout.sectionTitle}>
              Quick actions
            </Text>
            <View style={styles.quickActions}>
              {[
                {
                  label: "Log weight",
                  icon: "weight" as const,
                  action: () => {
                    setMessage("");
                    setShowWeight(true);
                  },
                },
                {
                  label: "View plan",
                  icon: "plan" as const,
                  action: () => replacePage("Plan"),
                },
                {
                  label: "Ask AI Coach",
                  icon: "coach" as const,
                  action: () => replacePage("AICoach"),
                },
              ].map((action) => (
                <Pressable
                  key={action.label}
                  accessibilityRole="button"
                  onPress={action.action}
                  style={({ pressed }) => [
                    styles.quickAction,
                    pressed && layout.pressed,
                  ]}
                >
                  <Icon name={action.icon} />
                  <Text style={styles.quickText}>{action.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={layout.sectionTitle}>
              Today's workout
            </Text>
            <View style={layout.card}>
              <View style={layout.row}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{weekday.toUpperCase()}</Text>
                </View>
                <Icon name="workout" />
              </View>
              <Text style={styles.workoutTitle}>
                {today
                  ? restDay
                    ? "Rest & recharge"
                    : readable(today.FocusArea)
                  : data.days === null
                    ? "Schedule unavailable"
                    : "No workout scheduled"}
              </Text>
              <Text style={layout.description}>
                {today
                  ? restDay
                    ? "Recovery is part of your progress. Take today at your own pace."
                    : `${data.profile.place === "gym" ? "Gym" : "Home"} training · ${completedToday ? "Completed today. Great work!" : "Your next step toward a stronger you."}`
                  : "Your training schedule will appear here when it's available."}
              </Text>
              {today && !restDay ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowWorkout(true)}
                  style={({ pressed }) => [
                    layout.button,
                    pressed && layout.pressed,
                  ]}
                >
                  <Text style={layout.buttonText}>View workout</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={layout.card}>
            <View style={layout.row}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                This week
              </Text>
              <Text style={styles.statHint}>
                {completed !== null
                  ? `${completed} completed`
                  : "Logs unavailable"}
              </Text>
            </View>
            <View style={styles.week}>
              {weekDates(now).map((key, index) => {
                const done =
                  key <= todayKey &&
                  data.workouts?.some(
                    (log) => log.CompletedDate.slice(0, 10) === key,
                  );
                return (
                  <View
                    key={key}
                    accessibilityLabel={`${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][index]}${key === todayKey ? ", today" : ""}, ${done ? "workout completed" : data.workouts === null ? "logs unavailable" : "no completed workout"}`}
                    style={[
                      styles.weekDay,
                      key === todayKey && styles.today,
                      done && styles.completed,
                    ]}
                  >
                    <Text style={styles.dayLabel}>
                      {["M", "T", "W", "T", "F", "S", "S"][index]}
                    </Text>
                    <Text
                      style={[styles.dayStatus, done && styles.completeText]}
                    >
                      {done ? "✓" : key.slice(8)}
                    </Text>
                  </View>
                );
              })}
            </View>
            <Text style={styles.statHint}>
              One session at a time. Keep showing up for yourself.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            accessibilityState={{ disabled: loading, busy: loading }}
            onPress={load}
            style={({ pressed }) => [
              layout.secondaryButton,
              (pressed || loading) && layout.pressed,
            ]}
          >
            <Text style={layout.link}>
              {loading ? "Refreshing…" : "Refresh overview"}
            </Text>
          </Pressable>
          <Text style={styles.footer}>
            Made for your pace. Built around your goals.{"\n"}Daily activity
            follows UTC.
          </Text>
        </>
      ) : null}
      {showWeight ? (
        <WeightCheckIn
          onClose={() => setShowWeight(false)}
          onSaved={() => {
            setShowWeight(false);
            setMessage("Weight check-in saved.");
            void load();
          }}
        />
      ) : null}
      {showWorkout && today ? (
        <WorkoutDetails day={today} onClose={() => setShowWorkout(false)} />
      ) : null}
    </Screen>
  );
};

export default Home;
