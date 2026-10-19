import { Text, TextInput, View } from "react-native";
import { navigatePage, replacePage } from "../global/navigation";
import { useRef, useState } from "react";
import { API } from "../api/general";
import { showError } from "../errors/errorService";
import { IsValidAuth, NormalizeAuthField } from "../validators/auth";
import AuthScreen from "../components/AuthScreen";
import ActionButton from "../components/ActionButton";
import styles from "../css/Auth";
import { colors } from "../css/theme";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const sendData = async () => {
    if (submitting.current) return;
    const normalizedUsername = NormalizeAuthField(username);
    const normalizedEmail = NormalizeAuthField(email);
    if (!IsValidAuth(normalizedUsername, normalizedEmail, password)) return;
    submitting.current = true;
    setSaving(true);
    try {
      await API("/register", "POST", {
        username: normalizedUsername,
        email: normalizedEmail,
        password,
      });
      navigatePage("Verify", { email: normalizedEmail });
    } catch (error) {
      showError(error);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return (
    <AuthScreen
      title="Start your journey"
      description="Create an account for a plan built around you."
    >
      <View style={styles.field}>
        <Text style={styles.label}>Username</Text>
        <TextInput
          accessibilityLabel="Username"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          editable={!saving}
          style={styles.input}
          placeholderTextColor={colors.muted}
          placeholder="Username"
          value={username}
          onChangeText={setUsername}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          accessibilityLabel="Email"
          autoComplete="email"
          editable={!saving}
          style={styles.input}
          placeholderTextColor={colors.muted}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          accessibilityLabel="Password"
          autoComplete="new-password"
          editable={!saving}
          style={styles.input}
          placeholderTextColor={colors.muted}
          secureTextEntry
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
        />
      </View>
      <ActionButton
        title={saving ? "Creating account…" : "Create account"}
        onPress={sendData}
        busy={saving}
      />
      <ActionButton
        title="Already have an account? Sign in"
        onPress={() => replacePage("Login")}
        disabled={saving}
        secondary
      />
    </AuthScreen>
  );
};

export default Register;
