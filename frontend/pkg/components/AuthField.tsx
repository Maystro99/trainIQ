import {
  useContext,
  useId,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { HintContext } from "./HintContext";
import styles from "../css/Auth";
import { colors } from "../css/theme";

type Props = Omit<TextInputProps, "style" | "ref"> & {
  label: string;
  hint?: ReactNode;
  below?: ReactNode;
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
  below,
  error,
  valid = false,
  inputRef,
  inside,
  onBlur,
  ...input
}: Props) {
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  const hints = useContext(HintContext);
  const hintId = useId();
  const [localOpen, setLocalOpen] = useState(false);
  const showHint = hints ? hints.openId === hintId : localOpen;
  const setShowHint = (open: boolean) =>
    hints ? hints.setOpenId(open ? hintId : null) : setLocalOpen(open);
  const [iconX, setIconX] = useState(0);
  // Only complain about a value the user typed that is actually not acceptable.
  const showError = touched && !focused && !!error && !valid && !!input.value;
  const showValid = valid && !!input.value && !showError;
  return (
    <View style={[styles.field, showHint && !!hint && styles.fieldOpen]}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {hint ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label} instructions`}
            accessibilityState={{ expanded: showHint }}
            hitSlop={12}
            onLayout={(event) => setIconX(event.nativeEvent.layout.x)}
            onPress={() => setShowHint(!showHint)}
            onTouchStart={(event) => event.stopPropagation()}
            style={[styles.infoButton, showHint && styles.infoButtonOn]}
          >
            <Text style={[styles.infoText, showHint && styles.infoTextOn]}>
              i
            </Text>
          </Pressable>
        ) : null}
      </View>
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
              setShowHint(false);
              hints?.setFieldFocused?.(true);
              input.onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              setTouched(true);
              hints?.setFieldFocused?.(false);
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
      ) : null}
      {below}
      {showHint && hint ? (
        <View style={styles.popover}>
          <View style={[styles.popoverArrow, { left: iconX + 2 }]} />
          {typeof hint === "string" ? (
            <Text style={styles.popoverText}>{hint}</Text>
          ) : (
            hint
          )}
        </View>
      ) : null}
    </View>
  );
}
