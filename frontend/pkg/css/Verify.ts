import { StyleSheet } from "react-native";

const styles = StyleSheet.create({
  container: {
    padding: 24,
    gap: 16,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  description: { color: "#374151", fontSize: 16, lineHeight: 24 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    color: "#111827",
    backgroundColor: "#ffffff",
  },
  success: { color: "#166534", fontSize: 14, lineHeight: 22 },
  recovery: { gap: 12 },
});

export default styles;
