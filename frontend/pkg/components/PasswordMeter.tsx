import { View } from "react-native";
import { colors } from "../css/theme";
import { passwordRules } from "./PasswordRules";

// Five segments, one per requirement: red while the password is not yet
// acceptable, green once every requirement is met.
export default function PasswordMeter({ password }: { password: string }) {
  if (!password) return null;
  const rules = passwordRules(password);
  const met = rules.filter((rule) => rule.met).length;
  const color = met === rules.length ? colors.success : colors.error;
  return (
    <View
      accessibilityLabel={`Password strength: ${met} of ${rules.length} requirements met`}
      style={{ flexDirection: "row", gap: 4 }}
    >
      {rules.map((rule, index) => (
        <View
          key={rule.label}
          style={{
            flex: 1,
            height: 5,
            borderRadius: 3,
            backgroundColor: index < met ? color : colors.border,
          }}
        />
      ))}
    </View>
  );
}
