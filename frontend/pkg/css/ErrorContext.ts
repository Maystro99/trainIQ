import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 10,
  },
  toast: { backgroundColor: "#991b1b", padding: 16, borderRadius: 10 },
  text: { color: "#ffffff", fontSize: 15 },
  dismiss: { color: "#ffffff", fontSize: 12, marginTop: 8 },
});

export const getOverlayStyle = (topInset: number): StyleProp<ViewStyle> => [
  styles.overlay,
  { top: topInset + 12 },
];

export default styles;
