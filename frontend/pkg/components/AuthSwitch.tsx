import { Pressable, Text, View } from "react-native";
import styles from "../css/Auth";

export default function AuthSwitch({
  prompt,
  action,
  label,
  onPress,
  disabled = false,
}: {
  prompt: string;
  action: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.switchRow}>
      <Text style={styles.switchText}>{prompt}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.switchButton,
          pressed && { opacity: 0.65 },
        ]}
      >
        <Text style={styles.switchLink}>{action}</Text>
      </Pressable>
    </View>
  );
}
