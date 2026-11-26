import { StyleSheet } from "react-native";
import { colors } from "./theme";

const RAIL = 22;
const DOT = 12;

export default StyleSheet.create({
  group: { gap: 4 },
  dayHeading: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    paddingTop: 12,
    paddingBottom: 6,
  },
  entry: { flexDirection: "row", alignItems: "stretch", gap: 10 },
  rail: { width: RAIL, alignItems: "center" },
  line: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.border,
  },
  lineFirst: { top: 18 },
  lineLast: { bottom: undefined, height: 18 },
  lineSingle: { display: "none" },
  dot: {
    marginTop: 12,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.primary,
  },
  card: {
    flex: 1,
    marginBottom: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cardCopy: { flex: 1, gap: 4 },
  title: { color: colors.text, fontSize: 16, fontWeight: "700" },
  detail: { color: colors.secondary, fontSize: 13, lineHeight: 19 },
  note: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    fontStyle: "italic",
  },
  chevron: { fontSize: 22, color: colors.muted },
});
