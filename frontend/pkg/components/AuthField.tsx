import { useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import styles from "../css/Auth";
import { colors } from "../css/theme";

type Props = Omit<TextInputProps, "style" | "ref"> & {
  label: string;
  hint?: string;
  error?: string;
  valid?: boolean;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  inside?: ReactNode;
};

// Label above, focus ring on the active field, errors only after the user
// leaves the field, and a check mark once the value is acceptable.
export default function AuthField({
  label,
  hint,
  error,
  valid = false,
  inputRef,
  inside,
  onBlur,
  ...input
}: Props) {
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  // Only complain about a value the user typed that is actually not acceptable.
  const showError = touched && !focused && !!error && !valid && !!input.value;
  const showValid = valid && !!input.value && !showError;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <View
          style={[
            styles.inputWrap,
            focused && styles.inputFocused,
            showError && styles.inputInvalid,
          ]}
        >
          <TextInput
            accessibilityLabel={label}
            ref={inputRef}
            placeholderTextColor={colors.muted}
            {...input}
            onFocus={(event) => {
              setFocused(true);
              input.onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              setTouched(true);
              onBlur?.(event);
            }}
            style={styles.inputText}
          />
          {showValid && !inside ? (
            <Text
              accessibilityLabel={`${label} looks good`}
              style={styles.validMark}
            >
              ✓
            </Text>
          ) : null}
          {inside}
        </View>
      </View>
      {showError ? (
        <Text accessibilityRole="alert" style={styles.hintError}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
