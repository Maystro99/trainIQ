import { Button, StyleSheet, Text, TextInput, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../App";
import { useEffect, useRef, useState } from "react";
import { API, APIError } from "../api/general";
import { showError } from "../errors/errorService";
import { replacePage } from "../global/navigation";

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
      showError("Enter the 6-digit code from your email.");
      return;
    }
    action.current = "verify";
    setPending("verify");
    try {
      await API("/verify", "POST", { email, token });
      replacePage("Login");
    } catch (error) {
      showError(error);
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
    try {
      await API("/resend", "POST", { email });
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
      showError(error);
    } finally {
      action.current = null;
      setPending(null);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.description}>Enter the code sent to {email}</Text>
      <TextInput
        accessibilityLabel="Verification code"
        placeholder="6-digit code"
        value={token}
        onChangeText={(value) => setToken(value.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        editable={!busy && !registerAgain && !!email}
        style={styles.input}
      />
      <Button
        title={pending === "verify" ? "Verifying…" : "Verify"}
        onPress={sendData}
        disabled={busy || registerAgain || !email}
      />
      <Text style={styles.description}>
        Didn't receive a code? Check your spam folder or request another.
      </Text>
      <Button
        title={
          pending === "resend"
            ? "Sending code…"
            : cooldown > 0
              ? `Resend in ${cooldown}s`
              : "Resend code"
        }
        onPress={resend}
        disabled={busy || cooldown > 0 || registerAgain || !email}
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
          <Button
            title="Register again"
            onPress={() => replacePage("Register")}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    gap: 16,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  description: { color: "#374151", fontSize: 16, lineHeight: 24 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    color: "#111827",
    backgroundColor: "#ffffff",
  },
  success: { color: "#166534", fontSize: 14, lineHeight: 22 },
  recovery: { gap: 12 },
});

export default Verify;
