import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import styles from "../css/Auth";

export default function AuthScreen({
  title,
  description,
  children,
  footer,
  onBack,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  onBack?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View
          style={[styles.hero, { paddingTop: Math.max(insets.top, 16) + 12 }]}
        >
          <View style={styles.heroInner}>
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={onBack}
                style={styles.back}
              >
                <Text style={styles.backText}>‹ Back</Text>
              </Pressable>
            ) : null}
            <View style={styles.brand}>
              <View style={styles.brandMark}>
                <Text style={styles.brandLetter}>T</Text>
              </View>
              <Text style={styles.brandName}>TrainIQ</Text>
            </View>
            <Text style={styles.tagline}>
              Your training plan, nutrition targets and AI coach, built around
              your goals.
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) },
          ]}
        >
          <View style={styles.form}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
              <Text style={styles.subtitle}>{description}</Text>
            </View>
            <View style={styles.card}>{children}</View>
            {footer}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
