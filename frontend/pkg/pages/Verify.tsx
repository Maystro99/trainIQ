import { Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../App";
import { useEffect, useRef, useState } from "react";
import { API, APIError } from "../api/general";
import styles from "../css/Verify";
import authStyles from "../css/Auth";
import { messageOf } from "../errors/messageOf";
import FormNotice from "../components/FormNotice";
import { navigationRef, replacePage, resetPage } from "../global/navigation";
import AuthScreen from "../components/AuthScreen";
import ActionButton from "../components/ActionButton";
import { colors } from "../css/theme";

type Props = NativeStackScreenProps<RootStackParamList, "Verify">;
const RESEND_COOLDOWN_MS = 30_000;
type PendingAction = "verify" | "resend" | null;

const Verify = ({ route }: Props) => {
  const email = route?.params?.email;
  const [token, setToken] = useState("");
  const [pending, setPending] = useState<PendingAction>(null);
  const action = useRef<PendingAction>(null);
  const [resendAt, setResendAt] = useState(
    () => Date.now() + RESEND_COOLDOWN_MS,
  );
  const [cooldown, setCooldown] = useState(30);
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [registerAgain, setRegisterAgain] = useState(false);
  const busy = pending !== null;

  useEffect(() => {
    // Use elapsed time so returning from the background keeps the countdown accurate.
    const updateCooldown = () => {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setCooldown(remaining);
      return remaining;
    };
    if (updateCooldown() === 0) return;
    const timer = setInterval(() => {
      if (updateCooldown() === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  const startCooldown = () => {
    setResendAt(Date.now() + RESEND_COOLDOWN_MS);
    setCooldown(30);
  };

  const sendData = async () => {
    if (action.current || !email || registerAgain) return;
    if (!/^\d{6}$/.test(token)) {
      setFormError("Enter the 6-digit code from your email.");
      return;
    }
    action.current = "verify";
    setPending("verify");
    setFormError("");
    try {
      await API("/verify", "POST", { email, token }, { reportErrors: false });
      resetPage("Login");
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      action.current = null;
      setPending(null);
    }
  };

  const resend = async () => {
    if (action.current || !email || registerAgain || Date.now() < resendAt)
      return;
    action.current = "resend";
    setPending("resend");
    setMessage("");
    setFormError("");
    try {
      await API("/resend", "POST", { email }, { reportErrors: false });
      setToken("");
      setMessage(
        "A new code has been sent to your email. Use the latest code to verify.",
      );
      startCooldown();
    } catch (error) {
      if (error instanceof APIError) {
        if (error.status === 403) startCooldown();
        if (error.status === 400) setRegisterAgain(true);
      }
      setFormError(messageOf(error));
    } finally {
      action.current = null;
      setPending(null);
    }
  };

  return (
    <AuthScreen
      onBack={() =>
        navigationRef.canGoBack()
          ? navigationRef.goBack()
          : replacePage("Register")
      }
      title="Check your inbox"
      description={`Enter the 6-digit code sent to ${email ?? "your email"}.`}
    >
      {email ? (
        <View style={authStyles.emailChip}>
          <Text style={authStyles.emailChipText}>{email}</Text>
        </View>
      ) : null}
      <TextInput
        accessibilityLabel="Verification code"
        placeholder="••••••"
        maxLength={6}
        returnKeyType="done"
        value={token}
        onChangeText={(value) => {
          setToken(value.replace(/\D/g, "").slice(0, 6));
          setFormError("");
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        editable={!busy && !registerAgain && !!email}
        style={styles.input}
        placeholderTextColor={colors.muted}
      />
      <FormNotice message={formError} />
      <ActionButton
        title={pending === "verify" ? "Verifying…" : "Verify"}
        onPress={sendData}
        disabled={busy || registerAgain || !email}
        busy={pending === "verify"}
      />
      <Text style={styles.description}>
        Didn't receive a code? Check your spam folder or request another.
      </Text>
      <ActionButton
        title={
          pending === "resend"
            ? "Sending code…"
            : cooldown > 0
              ? `Resend in ${cooldown}s`
              : "Resend code"
        }
        onPress={resend}
        disabled={busy || cooldown > 0 || registerAgain || !email}
        busy={pending === "resend"}
        secondary
      />
      {message ? (
        <Text
          role="status"
          accessibilityLiveRegion="polite"
          style={styles.success}
        >
          {message}
        </Text>
      ) : null}
      {registerAgain || !email ? (
        <View style={styles.recovery}>
          <Text accessibilityRole="alert" style={styles.description}>
            Please register again to receive a new verification code.
          </Text>
          <ActionButton
            title="Register again"
            onPress={() => replacePage("Register")}
          />
        </View>
      ) : null}
    </AuthScreen>
  );
};

export default Verify;
