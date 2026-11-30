import { TextInput } from "react-native";
import { navigatePage, replacePage } from "../global/navigation";
import { useRef, useState, type ComponentRef } from "react";
import { API } from "../api/general";
import { messageOf } from "../errors/messageOf";
import FormNotice from "../components/FormNotice";
import {
  IsValidEmail,
  IsValidPassword,
  IsValidUsername,
  NormalizeAuthField,
} from "../validators/auth";
import AuthScreen from "../components/AuthScreen";
import PasswordRules from "../components/PasswordRules";
import PasswordMeter from "../components/PasswordMeter";
import AuthField from "../components/AuthField";
import PasswordField from "../components/PasswordField";
import AuthSwitch from "../components/AuthSwitch";
import ActionButton from "../components/ActionButton";
import styles from "../css/Auth";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const submitting = useRef(false);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const sendData = async () => {
    if (submitting.current) return;
    const normalizedUsername = NormalizeAuthField(username);
    const normalizedEmail = NormalizeAuthField(email);
    const problem = !IsValidUsername(normalizedUsername)
      ? "Your username needs 3–20 letters, with no numbers, spaces or symbols."
      : !IsValidEmail(normalizedEmail)
        ? "Enter a valid email address, like name@example.com."
        : !IsValidPassword(password)
          ? "Your password needs at least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol."
          : "";
    setFormError(problem);
    if (problem) return;
    submitting.current = true;
    setSaving(true);
    try {
      await API(
        "/register",
        "POST",
        {
          username: normalizedUsername,
          email: normalizedEmail,
          password,
        },
        { reportErrors: false },
      );
      navigatePage("Verify", { email: normalizedEmail });
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };
  return (
    <AuthScreen
      title="Start your journey"
      description="Create an account for a plan built around you."
      footer={
        <AuthSwitch
          prompt="Already have an account?"
          action="Sign in"
          label="Already have an account? Sign in"
          disabled={saving}
          onPress={() => replacePage("Login")}
        />
      }
    >
      <AuthField
        label="Username"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        editable={!saving}
        placeholder="e.g. alexfit"
        hint="3–20 letters, no numbers or spaces."
        error="Use 3–20 letters only, with no numbers, spaces or symbols."
        valid={IsValidUsername(NormalizeAuthField(username))}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailInput.current?.focus()}
        value={username}
        onChangeText={(value) => {
          setUsername(value);
          setFormError("");
        }}
      />
      <AuthField
        label="Email"
        inputRef={emailInput}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!saving}
        placeholder="name@example.com"
        hint="We'll send a 6-digit verification code here."
        error="Enter a valid email address."
        valid={IsValidEmail(NormalizeAuthField(email))}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setFormError("");
        }}
      />
      <PasswordField
        inputRef={passwordInput}
        error="Password doesn't meet all requirements yet."
        valid={IsValidPassword(password)}
        autoComplete="new-password"
        editable={!saving}
        returnKeyType="go"
        onSubmitEditing={sendData}
        placeholder="Create a password"
        hint={<PasswordRules password={password} />}
        below={<PasswordMeter password={password} />}
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          setFormError("");
        }}
      />
      <FormNotice message={formError} />
      <ActionButton
        title={saving ? "Creating account…" : "Create account"}
        onPress={sendData}
        busy={saving}
      />
    </AuthScreen>
  );
};

export default Register;
