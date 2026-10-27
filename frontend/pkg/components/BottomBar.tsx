import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { replacePage } from "../global/navigation";
import styles from "../css/BottomBar";
import { colors } from "../css/theme";
import Icon, { type IconName } from "./Icon";

export type TabName = "Home" | "Plan" | "Progress" | "AICoach" | "Profile";
const tabs: { route: TabName; label: string; icon: IconName }[] = [
  { route: "Home", label: "Home", icon: "home" },
  { route: "Plan", label: "Plan", icon: "plan" },
  { route: "Progress", label: "Progress", icon: "progress" },
  { route: "AICoach", label: "KITO", icon: "coach" },
  { route: "Profile", label: "Profile", icon: "profile" },
];

export default function BottomBar({ active }: { active: TabName }) {
  const insets = useSafeAreaInsets();
  const currentRoute = useRoute();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map((tab) => (
          <Pressable
            key={tab.route}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active === tab.route }}
            aria-selected={active === tab.route}
            onPress={() => {
              if (active !== tab.route || currentRoute.name !== tab.route)
                replacePage(tab.route);
            }}
            style={({ pressed }) => [
              styles.tab,
              active === tab.route && styles.tabActive,
              pressed && { opacity: 0.65 },
            ]}
          >
            <Icon
              name={tab.icon}
              color={active === tab.route ? colors.primary : colors.muted}
            />
            <Text
              style={[styles.label, active === tab.route && styles.labelActive]}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
