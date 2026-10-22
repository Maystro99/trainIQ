import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { APIError } from "../api/general";
import { fetchPlans } from "../api/plan";
import ActionButton from "../components/ActionButton";
import Icon from "../components/Icon";
import Screen from "../components/Screen";
import WorkoutDetails from "../components/WorkoutDetails";
import { readable, weightLabel, type WorkoutDay } from "../global/home";
import { replacePage } from "../global/navigation";
import {
  goalLabel,
  planWeek,
  splitLabel,
  weekdays,
  type PlanData,
} from "../global/plan";
import styles from "../css/Plan";
import layout from "../css/Layout";
import { colors } from "../css/theme";

export default function Plan() {
  const [data, setData] = useState<PlanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedName, setSelectedName] = useState<string>(
    () => weekdays[(new Date().getUTCDay() + 6) % 7],
  );
  const [details, setDetails] = useState<WorkoutDay | null>(null);
  const mounted = useRef(false);
  const pending = useRef(false);

  const load = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const next = await fetchPlans();
      if (mounted.current) setData(next);
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof APIError && error.status === 401)
        replacePage("Login");
      else if (error instanceof APIError && error.status === 404)
        replacePage("CreateProfile");
      else setFailed(true);
    } finally {
      pending.current = false;
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const week = planWeek(data?.days ?? [], data?.workout?.ID ?? 0);
  const selected = week.find((day) => day.name === selectedName) ?? week[0];
  const rest = selected.day?.FocusArea.toLowerCase() === "rest";
  const scheduleUnavailable = data?.unavailable.includes("schedule");
  const weekLabel = (index: number) =>
    new Date(`${week[index].date}T00:00:00Z`).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });

  return (
    <Screen
      active="Plan"
      refreshControl={
        <RefreshControl
          refreshing={loading && !!data}
          onRefresh={load}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name="plan" />
        </View>
        <View style={styles.headerCopy}>
          <Text style={layout.eyebrow}>BUILT AROUND YOU</Text>
          <Text accessibilityRole="header" style={layout.title}>
            Your plan
          </Text>
        </View>
      </View>
      <Text style={layout.description}>
        Your training. Your nutrition. A little direction for every day.
      </Text>

      {loading && !data ? (
        <View style={layout.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text accessibilityLiveRegion="polite" style={layout.description}>
            Loading your plan…
          </Text>
        </View>
      ) : null}

      {failed || !!data?.unavailable.length ? (
        <View style={styles.banner}>
          <Text accessibilityRole="alert" style={layout.description}>
            {data
              ? "Some of your plan couldn't be refreshed. Try again to load the missing details."
              : "Your plan couldn't be loaded. Check your connection and try again."}
          </Text>
          <ActionButton
            title="Try again"
            onPress={load}
            busy={loading}
            secondary
          />
        </View>
      ) : null}

      {data ? (
        <>
          {data.workout ? (
            <View style={styles.hero}>
              <Text style={styles.heroEyebrow}>YOUR WEEK, WITH PURPOSE</Text>
              <View style={layout.heading}>
                <Text accessibilityRole="header" style={styles.heroTitle}>
                  {splitLabel(data.workout.Type)}
                </Text>
                <Text style={styles.heroText}>
                  {goalLabel(data.workout.Goal)} ·{" "}
                  {readable(data.profile.place)} training
                </Text>
              </View>
              <View style={styles.heroStats}>
                <View style={styles.heroStat}>
                  <Text style={styles.heroNumber}>{data.workout.Days}</Text>
                  <Text style={styles.heroLabel}>
                    training {data.workout.Days === 1 ? "day" : "days"} / week
                  </Text>
                </View>
                <View style={styles.heroStat}>
                  <Text style={styles.heroNumber}>{7 - data.workout.Days}</Text>
                  <Text style={styles.heroLabel}>
                    rest {data.workout.Days === 6 ? "day" : "days"} / week
                  </Text>
                </View>
                <View style={styles.heroStat}>
                  <Text style={styles.heroNumber}>
                    {weightLabel(data.profile.target_weight)} kg
                  </Text>
                  <Text style={styles.heroLabel}>your target weight</Text>
                </View>
              </View>
            </View>
          ) : null}

          <View style={styles.section}>
            <ActionButton
              title="Explore the exercise library"
              onPress={() => replacePage("Exercises")}
              secondary
            />
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                Weekly training
              </Text>
              <Icon name="workout" />
            </View>
            {data.workout ? (
              <>
                <Text style={styles.caption}>
                  {weekLabel(0)} – {weekLabel(6)} · UTC
                </Text>
                <View style={styles.week} accessibilityRole="tablist">
                  {week.map((slot) => {
                    const active = slot.name === selectedName;
                    const isRest = slot.day?.FocusArea.toLowerCase() === "rest";
                    return (
                      <Pressable
                        key={slot.name}
                        accessibilityRole="tab"
                        accessibilityLabel={`${slot.name}${slot.today ? ", today" : ""}, ${slot.day ? (isRest ? "rest day" : readable(slot.day.FocusArea)) : "schedule unavailable"}`}
                        accessibilityState={{ selected: active }}
                        hitSlop={2}
                        onPress={() => setSelectedName(slot.name)}
                        style={({ pressed }) => [
                          styles.weekDay,
                          slot.today && styles.today,
                          active && styles.selectedDay,
                          pressed && layout.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.weekLabel,
                            active && styles.selectedText,
                          ]}
                        >
                          {slot.name.slice(0, 3)}
                        </Text>
                        <Text
                          style={[
                            styles.weekNumber,
                            active && styles.selectedText,
                          ]}
                        >
                          {Number(slot.date.slice(-2))}
                        </Text>
                        <View
                          style={[
                            styles.weekDot,
                            isRest && styles.restDot,
                            !slot.day && styles.missingDot,
                            active && slot.day && styles.selectedDot,
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
                <View style={layout.card}>
                  <View style={styles.workoutHeader}>
                    <View style={styles.headerIcon}>
                      <Icon name={rest ? "plan" : "workout"} />
                    </View>
                    <View style={styles.workoutCopy}>
                      <Text style={styles.caption}>{selected.name}</Text>
                      <Text
                        accessibilityRole="header"
                        style={styles.workoutTitle}
                      >
                        {selected.day
                          ? rest
                            ? "Rest & recharge"
                            : readable(selected.day.FocusArea)
                          : "No session available"}
                      </Text>
                    </View>
                    {selected.today ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>TODAY</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={layout.description}>
                    {scheduleUnavailable
                      ? "Your schedule couldn't be loaded. Pull down to try again."
                      : !selected.day
                        ? "No session has been assigned to this day yet."
                        : rest
                          ? "No workout is scheduled. Give yourself time to recover and recharge."
                          : "Your exercises, sets, reps and rest times are ready. Take it one exercise at a time."}
                  </Text>
                  {selected.day && !rest ? (
                    <ActionButton
                      title="View workout"
                      onPress={() => setDetails(selected.day)}
                    />
                  ) : rest ? (
                    <View
                      style={[
                        styles.badge,
                        styles.restBadge,
                        { alignSelf: "flex-start" },
                      ]}
                    >
                      <Text style={[styles.badgeText, styles.restText]}>
                        RECOVERY IS PART OF THE PLAN
                      </Text>
                    </View>
                  ) : null}
                </View>
              </>
            ) : (
              <View style={[layout.card, styles.empty]}>
                <Text style={layout.value}>
                  {data.unavailable.includes("workout")
                    ? "Training plan unavailable"
                    : "Your training plan isn't ready yet"}
                </Text>
                <Text style={layout.description}>
                  {data.unavailable.includes("workout")
                    ? "Pull down to try loading it again."
                    : "Your training schedule will appear here when a workout plan is available."}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={layout.sectionTitle}>
                Daily nutrition
              </Text>
              <Icon name="plan" />
            </View>
            <View style={layout.card}>
              {data.nutrition ? (
                <>
                  <View style={layout.row}>
                    <Text style={layout.label}>Your daily energy target</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>PER DAY</Text>
                    </View>
                  </View>
                  <Text style={styles.calorieValue}>
                    {data.nutrition.DailyCalories.toLocaleString()}
                    <Text style={styles.calorieUnit}> kcal</Text>
                  </Text>
                  <View style={styles.macroRow}>
                    {[
                      {
                        label: "Protein",
                        value: data.nutrition.Protien,
                        color: colors.primary,
                      },
                      {
                        label: "Carbs",
                        value: data.nutrition.Carb,
                        color: colors.success,
                      },
                      {
                        label: "Fats",
                        value: data.nutrition.Fat,
                        color: colors.secondary,
                      },
                    ].map((macro) => (
                      <View key={macro.label} style={styles.macro}>
                        <View
                          style={[
                            styles.macroAccent,
                            { backgroundColor: macro.color },
                          ]}
                        />
                        <Text style={styles.macroLabel}>{macro.label}</Text>
                        <Text style={styles.macroValue}>
                          {weightLabel(macro.value)}
                          <Text style={styles.macroUnit}> g</Text>
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text style={styles.caption}>
                    Daily targets based on your profile.
                  </Text>
                </>
              ) : (
                <View style={styles.empty}>
                  <Text style={layout.value}>
                    {data.unavailable.includes("nutrition")
                      ? "Nutrition targets unavailable"
                      : "Your nutrition plan isn't ready yet"}
                  </Text>
                  <Text style={layout.description}>
                    {data.unavailable.includes("nutrition")
                      ? "Pull down to try loading them again."
                      : "Your daily calorie and macro targets will appear here when a nutrition plan is available."}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={layout.card}>
            <Text accessibilityRole="header" style={layout.sectionTitle}>
              Made for your goals
            </Text>
            {[
              { label: "Your goal", value: goalLabel(data.profile.goal) },
              {
                label: "Training location",
                value: readable(data.profile.place),
              },
              {
                label: "Activity level",
                value: readable(data.profile.activity_level),
              },
            ].map((item) => (
              <View key={item.label} style={styles.detailRow}>
                <Text style={layout.label}>{item.label}</Text>
                <Text style={styles.detailValue}>{item.value}</Text>
              </View>
            ))}
          </View>

          <View style={styles.coach}>
            <View style={styles.coachHeader}>
              <Icon name="coach" />
              <Text style={styles.coachTitle}>A little guidance from TIKO</Text>
            </View>
            <Text style={layout.description}>
              Questions about your routine or nutrition? Talk it through with
              your coach.
            </Text>
            <ActionButton
              title="Ask TIKO"
              onPress={() => replacePage("AICoach")}
              secondary
            />
          </View>
        </>
      ) : null}

      {details ? (
        <WorkoutDetails
          key={details.ID}
          day={details}
          onClose={() => setDetails(null)}
          onChanged={() => void load()}
        />
      ) : null}
    </Screen>
  );
}
