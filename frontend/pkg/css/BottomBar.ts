import { StyleSheet } from "react-native";
import { colors } from "./theme";

export default StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  tabs: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 920,
    alignSelf: "center",
  },
  tab: {
    flex: 1,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 12,
    paddingVertical: 6,
  },
  tabActive: { backgroundColor: colors.primarySoft },
  icon: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  labelActive: { color: colors.primary, fontWeight: "700" },
});
