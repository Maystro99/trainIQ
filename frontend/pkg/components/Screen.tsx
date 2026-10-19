import type { ReactElement, ReactNode } from "react";
import { ScrollView, View, type RefreshControlProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import styles from "../css/Layout";
import BottomBar, { type TabName } from "./BottomBar";

export default function Screen({
  active,
  children,
  refreshControl,
}: {
  active: TabName;
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
}) {
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.body}>{children}</View>
      </ScrollView>
      <BottomBar active={active} />
    </SafeAreaView>
  );
}
