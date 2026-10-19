import { ActivityIndicator, Pressable, Text } from "react-native";
import styles from "../css/Layout";
import { colors } from "../css/theme";

export default function ActionButton({
  title,
  onPress,
  disabled = false,
  busy = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      aria-busy={busy}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        secondary ? styles.secondaryButton : styles.button,
        (pressed || disabled || busy) && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          color={secondary ? colors.primary : colors.surface}
        />
      ) : null}
      <Text style={secondary ? styles.link : styles.buttonText}>{title}</Text>
    </Pressable>
  );
}
