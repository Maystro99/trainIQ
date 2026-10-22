import { StyleSheet } from "react-native";
import { colors } from "./theme";

export default StyleSheet.create({
  section: { gap: 14 },
  chips: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.secondary, fontSize: 13, fontWeight: "600" },
  chipSelectedText: { color: colors.surface },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, padding: 12, color: colors.text, fontSize: 16, backgroundColor: colors.surface },
  fields: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  field: { flex: 1, minWidth: 90, gap: 7 },
  setRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  success: { color: colors.success, fontSize: 14, lineHeight: 21 },
  exercise: {
    padding: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.background, gap: 10,
  },
  exerciseHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  exerciseCopy: { flex: 1, gap: 6 },
  arrow: { fontSize: 27, color: colors.primary },
  hint: { color: colors.primary, fontSize: 12, fontWeight: "600" },
  back: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  prescription: { backgroundColor: colors.primarySoft, padding: 16, borderRadius: 14, gap: 8 },
  prescriptionLabel: { color: colors.primary, fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
  prescriptionValue: { color: colors.text, fontSize: 16, fontWeight: "600", lineHeight: 24 },
  detail: { gap: 5 },
  videoLink: { color: colors.primary, fontSize: 13, lineHeight: 21, flexShrink: 1 },
});
