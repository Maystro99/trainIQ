import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { API, APIError } from "../api/general";
import { readable, weightLabel, type ProfileData } from "../global/home";
import { replacePage, resetPage } from "../global/navigation";
import Screen from "../components/Screen";
import ActionButton from "../components/ActionButton";
import styles from "../css/Layout";
import { colors } from "../css/theme";

function Details({
  title,
  items,
}: {
  title: string;
  items: { label: string; value: string }[];
}) {
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {items.map((item) => (
        <View key={item.label} style={styles.row}>
          <Text style={styles.label}>{item.label}</Text>
          <Text style={[styles.value, { flexShrink: 1, textAlign: "right" }]}>
            {item.value}
          </Text>
        </View>
      ))}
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
      const result = (await API("/profile", "QUERY")).Profile;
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
        <Text style={styles.eyebrow}>THE PLAN STARTS WITH YOU</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Your profile
        </Text>
        <Text style={styles.description}>
          The details that make your fitness plan personal.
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
          <Details
            title="About you"
            items={[
              { label: "Age", value: `${profile.age} years` },
              { label: "Gender", value: readable(profile.gender) },
            ]}
          />
          <Details
            title="Your measurements"
            items={[
              { label: "Height", value: `${weightLabel(profile.height)} cm` },
              {
                label: "Starting weight",
                value: `${weightLabel(profile.weight)} kg`,
              },
              {
                label: "Body fat",
                value: `${profile.body_fat.replace(/%$/, "")}%`,
              },
            ]}
          />
          <Details
            title="Your goal"
            items={[
              {
                label: "Fitness goal",
                value:
                  profile.goal === "weight_loss"
                    ? "Lose weight"
                    : "Gain weight",
              },
              {
                label: "Target weight",
                value: `${weightLabel(profile.target_weight)} kg`,
              },
            ]}
          />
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
