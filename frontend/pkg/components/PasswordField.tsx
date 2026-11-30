import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { Pressable, TextInput } from "react-native";
import styles from "../css/Auth";
import AuthField from "./AuthField";
import Icon from "./Icon";
import { colors } from "../css/theme";

export default function PasswordField({
  value,
  onChangeText,
  editable,
  autoComplete,
  onSubmitEditing,
  returnKeyType,
  inputRef,
  error,
  valid,
  placeholder = "Password",
  hint,
  below,
}: {
  value: string;
  onChangeText: (value: string) => void;
  editable: boolean;
  autoComplete: "current-password" | "new-password";
  onSubmitEditing?: () => void;
  returnKeyType?: "done" | "go";
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  error?: string;
  valid?: boolean;
  placeholder?: string;
  hint?: ReactNode;
  below?: ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <AuthField
      label="Password"
      hint={hint}
      below={below}
      inputRef={inputRef}
      error={error}
      valid={valid}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={autoComplete}
      editable={editable}
      secureTextEntry={!visible}
      placeholder={placeholder}
      returnKeyType={returnKeyType}
      onSubmitEditing={onSubmitEditing}
      value={value}
      onChangeText={onChangeText}
      inside={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? "Hide password" : "Show password"}
          accessibilityState={{ expanded: visible }}
          hitSlop={8}
          onPress={() => setVisible((current) => !current)}
          style={({ pressed }) => [styles.reveal, pressed && { opacity: 0.65 }]}
        >
          <Icon
            name={visible ? "eyeOff" : "eye"}
            color={visible ? colors.primary : colors.muted}
          />
        </Pressable>
      }
    />
  );
}
