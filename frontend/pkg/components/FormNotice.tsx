import { Text, View } from "react-native";
import styles from "../css/Auth";

// An error that stays next to the action until the user changes something.
export default function FormNotice({ message }: { message: string }) {
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={styles.notice}
    >
      <View style={styles.noticeMark}>
        <Text style={styles.noticeMarkText}>!</Text>
      </View>
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}
