import { StyleSheet } from "react-native";

const styles = StyleSheet.create({
  container: {
    padding: 24,
    gap: 16,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  description: { color: "#374151", fontSize: 14, lineHeight: 21 },
  input: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 12,
    fontSize: 24,
    letterSpacing: 8,
    textAlign: "center",
    fontWeight: "700",
    color: "#111827",
    backgroundColor: "#ffffff",
  },
  success: { color: "#166534", fontSize: 14, lineHeight: 22 },
  recovery: { gap: 12 },
});

export default styles;
