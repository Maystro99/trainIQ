import { useRef, useState, type ComponentRef } from "react";
import { TextInput, View } from "react-native";
import { API, APIError } from "../api/general";
import { messageOf } from "../errors/messageOf";
import FormNotice from "../components/FormNotice";
import { replacePage } from "../global/navigation";
import AuthScreen from "../components/AuthScreen";
import AuthField from "../components/AuthField";
import PasswordField from "../components/PasswordField";
import AuthSwitch from "../components/AuthSwitch";
import ActionButton from "../components/ActionButton";
import styles from "../css/Auth";

const Login = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const submitting = useRef(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const sendData = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setFormError("");
    try {
      await API(
        "/login",
        "POST",
        { username, password },
        { reportErrors: false },
      );
      replacePage("Home");
    } catch (error) {
      setFormError(
        error instanceof APIError && [400, 401].includes(error.status)
          ? "Incorrect username or password. Check them and try again."
          : messageOf(error),
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return (
    <AuthScreen
      title="Welcome back"
      description="Sign in and take the next step toward your goals."
      footer={
        <AuthSwitch
          prompt="New to TrainIQ?"
          action="Create an account"
          label="Create an account"
          disabled={saving}
          onPress={() => replacePage("Register")}
        />
      }
    >
      <AuthField
        label="Username"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        editable={!saving}
        placeholder="Your username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
        value={username}
        onChangeText={(value) => {
          setUsername(value);
          setFormError("");
        }}
      />
      <PasswordField
        inputRef={passwordInput}
        autoComplete="current-password"
        editable={!saving}
        returnKeyType="go"
        onSubmitEditing={sendData}
        placeholder="Your password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setFormError("");
        }}
      />
      <FormNotice message={formError} />
      <ActionButton
        title={saving ? "Signing in…" : "Sign in"}
        onPress={sendData}
        busy={saving}
      />
    </AuthScreen>
  );
};
export default Login;
