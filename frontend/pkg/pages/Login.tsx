import { useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { API } from "../api/general";
import { showError } from "../errors/errorService";
import { replacePage } from "../global/navigation";
import AuthScreen from "../components/AuthScreen";
import ActionButton from "../components/ActionButton";
import styles from "../css/Auth";
import { colors } from "../css/theme";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const sendData = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    try {
      await API("/login", "POST", {
        username,
        password,
      });
      replacePage("Home");
    } catch (error) {
      showError(error);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return (
    <AuthScreen
      title="Welcome back"
      description="Sign in and take the next step toward your goals."
    >
      <View style={styles.field}>
        <Text style={styles.label}>Username</Text>
        <TextInput
          accessibilityLabel="Username"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          editable={!saving}
          style={styles.input}
          placeholderTextColor={colors.muted}
          placeholder="Username"
          value={username}
          onChangeText={setUsername}
        ></TextInput>
      </View>
      <View style={styles.field}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          accessibilityLabel="Password"
          autoComplete="current-password"
          editable={!saving}
          style={styles.input}
          placeholderTextColor={colors.muted}
          secureTextEntry
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
        ></TextInput>
      </View>
      <ActionButton
        title={saving ? "Signing in…" : "Sign in"}
        onPress={sendData}
        busy={saving}
      />
      <ActionButton
        title="Create an account"
        onPress={() => replacePage("Register")}
        disabled={saving}
        secondary
      />
    </AuthScreen>
  );
};
export default Login;
