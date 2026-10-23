import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
    zIndex: 1000,
    elevation: 10,
  },
  toast: {
    backgroundColor: "#991b1b",
    padding: 16,
    borderRadius: 14,
    width: "100%",
    maxWidth: 560,
    minHeight: 48,
  },
  text: { color: "#ffffff", fontSize: 15, lineHeight: 22, fontWeight: "600" },
  dismiss: { color: "#ffffff", fontSize: 12, marginTop: 6, opacity: 0.85 },
});

export const getOverlayStyle = (topInset: number): StyleProp<ViewStyle> => [
  styles.overlay,
  { top: topInset + 12 },
];

export default styles;
