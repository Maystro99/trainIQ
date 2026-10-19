import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import styles from "../css/Auth";
import layout from "../css/Layout";

export default function AuthScreen({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        <View style={styles.form}>
          <View style={styles.heading}>
            <Text style={layout.eyebrow}>TRAINIQ · YOUR FITNESS COMPANION</Text>
            <Text accessibilityRole="header" style={layout.title}>
              {title}
            </Text>
            <Text style={layout.description}>{description}</Text>
          </View>
          <View style={styles.card}>{children}</View>
          <Text style={styles.footer}>Your plan starts with you.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
