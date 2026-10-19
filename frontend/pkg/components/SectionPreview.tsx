import { Pressable, Text, View } from "react-native";
import Screen from "./Screen";
import Icon, { type IconName } from "./Icon";
import type { TabName } from "./BottomBar";
import styles from "../css/Layout";
import { replacePage } from "../global/navigation";

export default function SectionPreview({
  active,
  title,
  description,
  icon,
}: {
  active: TabName;
  title: string;
  description: string;
  icon: IconName;
}) {
  return (
    <Screen active={active}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>TRAINIQ</Text>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      <View style={[styles.card, styles.centered]}>
        <Icon name={icon} />
        <Text style={styles.sectionTitle}>Coming soon</Text>
        <Text style={[styles.description, { textAlign: "center" }]}>
          For now, your daily overview is ready on Home.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => replacePage("Home")}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>Back to Home</Text>
        </Pressable>
      </View>
    </Screen>
  );
}
