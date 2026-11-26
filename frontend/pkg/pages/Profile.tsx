import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { API, APIError } from "../api/general";
import { readable, weightLabel, type ProfileData } from "../global/home";
import { replacePage, resetPage } from "../global/navigation";
import Screen from "../components/Screen";
import ActionButton from "../components/ActionButton";
import Icon from "../components/Icon";
import styles from "../css/Layout";
import { colors } from "../css/theme";

const profileStyles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: { color: colors.primary, fontSize: 22, fontWeight: "800" },
  heroLabel: {
    color: "#bfdbfe",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  heroGoal: { color: colors.surface, fontSize: 20, fontWeight: "800" },
  journey: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  journeyBox: { flex: 1, gap: 2 },
  journeyLabel: { color: "#bfdbfe", fontSize: 12, fontWeight: "600" },
  journeyValue: {
    color: colors.surface,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
  },
  journeyUnit: { fontSize: 14, fontWeight: "600", color: "#bfdbfe" },
  arrow: {
    color: "#bfdbfe",
    fontSize: 26,
    lineHeight: 34,
    textAlign: "center",
  },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.15)",
  },
  pillText: { color: colors.surface, fontSize: 13, fontWeight: "700" },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    flexGrow: 1,
    flexBasis: "45%",
    gap: 4,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  tileValue: { color: colors.text, fontSize: 20, fontWeight: "800" },
  rowLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  cardPad: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});

function Details({
  title,
  items,
}: {
  title: string;
  items: { label: string; value: string }[];
}) {
  return (
    <View style={profileStyles.cardPad}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={{ marginTop: 8 }}>
        {items.map((item, index) => (
          <View
            key={item.label}
            style={[
              profileStyles.rowLine,
              index === 0 && { borderTopWidth: 0 },
            ]}
          >
            <Text style={styles.label}>{item.label}</Text>
            <Text style={[styles.value, { flexShrink: 1, textAlign: "right" }]}>
              {item.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function Profile() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const logoutPending = useRef(false);
  const mounted = useRef(false);
  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const result = (
        await API("/profile", "QUERY", {}, { reportErrors: false })
      ).Profile;
      if (!result) throw new Error("Profile unavailable");
      if (mounted.current) setProfile(result);
    } catch (error) {
      if (!mounted.current) return;
      if (error instanceof APIError && error.status === 404)
        replacePage("CreateProfile");
      else if (error instanceof APIError && error.status === 401)
        replacePage("Login");
      else setFailed(true);
    } finally {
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

  async function signOut() {
    if (logoutPending.current || !profile?.UserID) return;
    logoutPending.current = true;
    setSigningOut(true);
    setLogoutError(false);
    try {
      await API(
        "/logout",
        "POST",
        { userId: profile.UserID },
        { reportErrors: false },
      );
      resetPage("Login");
    } catch (error) {
      if (error instanceof APIError && error.status === 401) resetPage("Login");
      else {
        setLogoutError(true);
        logoutPending.current = false;
        setSigningOut(false);
      }
    }
  }

  return (
    <Screen active="Profile">
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          Your profile
        </Text>
      </View>
      {loading ? (
        <ActivityIndicator
          accessibilityLabel="Loading profile"
          color={colors.primary}
        />
      ) : null}
      {failed ? (
        <View style={styles.card}>
          <Text accessibilityRole="alert" style={styles.error}>
            Your profile couldn't be loaded.
          </Text>
          <ActionButton title="Try again" onPress={load} disabled={loading} />
        </View>
      ) : null}
      {profile ? (
        <>
          <View style={profileStyles.hero}>
            <View style={profileStyles.heroTop}>
              <View style={profileStyles.avatar}>
                {profile.username ? (
                  <Text style={profileStyles.avatarLetter}>
                    {profile.username.charAt(0).toUpperCase()}
                  </Text>
                ) : (
                  <Icon name="profile" color={colors.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={profileStyles.heroLabel}>
                  {(profile.username || "YOUR PROFILE").toUpperCase()}
                </Text>
                <Text style={profileStyles.heroGoal}>
                  {profile.goal === "weight_loss"
                    ? "Lose weight"
                    : "Gain weight"}
                </Text>
              </View>
            </View>
            <View style={profileStyles.journey}>
              <View style={profileStyles.journeyBox}>
                <Text style={profileStyles.journeyLabel}>Start</Text>
                <Text style={profileStyles.journeyValue}>
                  {weightLabel(profile.weight)}
                  <Text style={profileStyles.journeyUnit}> kg</Text>
                </Text>
              </View>
              <Text style={profileStyles.arrow}>→</Text>
              <View
                style={[profileStyles.journeyBox, { alignItems: "flex-end" }]}
              >
                <Text style={profileStyles.journeyLabel}>Target</Text>
                <Text style={profileStyles.journeyValue}>
                  {weightLabel(profile.target_weight)}
                  <Text style={profileStyles.journeyUnit}> kg</Text>
                </Text>
              </View>
            </View>
            <View style={profileStyles.pills}>
              <View style={profileStyles.pill}>
                <Text style={profileStyles.pillText}>
                  {weightLabel(
                    Math.abs(profile.target_weight - profile.weight),
                  )}{" "}
                  kg to {profile.goal === "weight_loss" ? "lose" : "gain"}
                </Text>
              </View>
              <View style={profileStyles.pill}>
                <Text style={profileStyles.pillText}>
                  {profile.training_days} training{" "}
                  {profile.training_days === 1 ? "day" : "days"} a week
                </Text>
              </View>
            </View>
          </View>
          <View style={profileStyles.tiles}>
            {[
              { label: "Age", value: `${profile.age} years` },
              { label: "Gender", value: readable(profile.gender) },
              { label: "Height", value: `${weightLabel(profile.height)} cm` },
              {
                label: "Body fat",
                value: `${profile.body_fat.replace(/%$/, "")}%`,
              },
            ].map((tile) => (
              <View key={tile.label} style={profileStyles.tile}>
                <Text style={profileStyles.tileLabel}>{tile.label}</Text>
                <Text style={profileStyles.tileValue}>{tile.value}</Text>
              </View>
            ))}
          </View>
          <Details
            title="Training preferences"
            items={[
              { label: "Location", value: readable(profile.place) },
              {
                label: "Activity level",
                value: readable(profile.activity_level),
              },
              {
                label: "Training days",
                value: `${profile.training_days} / week`,
              },
            ]}
          />
          {logoutError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              You couldn't be signed out. Check your connection and try again.
            </Text>
          ) : null}
          <ActionButton
            title="Sign out"
            onPress={signOut}
            busy={signingOut}
            disabled={!profile.UserID}
            secondary
          />
        </>
      ) : null}
    </Screen>
  );
}
