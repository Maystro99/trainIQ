import { Text, View } from "react-native";
import styles from "../css/Auth";

// Display-only mirror of IsValidPassword so each requirement can be shown live.
const bytes = (value: string) => {
  let length = 0;
  for (const ch of value) {
    const code = ch.codePointAt(0)!;
    length += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
  }
  return length;
};

export function passwordRules(password: string) {
  return [
    {
      label: "8–72 characters",
      met: bytes(password) >= 8 && bytes(password) <= 72,
    },
    { label: "An uppercase letter", met: /\p{Lu}/u.test(password) },
    { label: "A lowercase letter", met: /\p{Ll}/u.test(password) },
    { label: "A digit", met: /\p{Nd}/u.test(password) },
    { label: "A symbol or punctuation", met: /[\p{P}\p{S}]/u.test(password) },
  ];
}

export default function PasswordRules({ password }: { password: string }) {
  const rules = passwordRules(password);
  return (
    <View
      accessibilityLabel={`Password requirements: ${rules.filter((r) => r.met).length} of ${rules.length} met`}
      style={styles.rules}
    >
      {rules.map((rule) => (
        <View
          key={rule.label}
          accessible
          accessibilityLabel={`${rule.label}, ${rule.met ? "met" : "not met"}`}
          style={styles.rule}
        >
          <Text style={[styles.ruleMark, rule.met && styles.ruleMet]}>
            {rule.met ? "✓" : "○"}
          </Text>
          <Text style={[styles.hint, rule.met && styles.ruleMet]}>
            {rule.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
