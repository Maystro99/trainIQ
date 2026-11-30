import { useState, type ReactNode } from "react";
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
import { HintContext } from "./HintContext";
import BrandMark from "./BrandMark";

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
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        onScrollBeginDrag={() => setOpenId(null)}
      >
        <HintContext.Provider value={{ openId, setOpenId }}>
          <View
            style={{ flexGrow: 1 }}
            onTouchStart={() => {
              if (openId) setOpenId(null);
            }}
          >
            <View
              style={[
                styles.hero,
                { paddingTop: Math.max(insets.top, 16) + 12 },
              ]}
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
                  <BrandMark size={40} light />
                  <Text style={styles.brandName}>TrainIQ</Text>
                </View>
                <Text style={styles.tagline}>
                  Your training plan, nutrition targets and AI coach, built
                  around your goals.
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
          </View>
        </HintContext.Provider>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
