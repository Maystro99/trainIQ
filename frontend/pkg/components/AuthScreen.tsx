import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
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

const TAGLINE =
  "Your training plan, nutrition targets and AI coach, built around your goals.";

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
  // 0 = blue hero sits over the page (rounded bottom), 1 = a field is focused
  // and the white sheet rises over the blue (rounded top).
  const progress = useRef(new Animated.Value(0)).current; // radii (JS)
  const motion = useRef(new Animated.Value(0)).current; // transforms (native)
  const [typed, setTyped] = useState(TAGLINE.length);
  const typeTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const typeTagline = () => {
    if (typeTimer.current) clearInterval(typeTimer.current);
    let count = 0;
    setTyped(0);
    typeTimer.current = setInterval(() => {
      count += 1;
      setTyped(count);
      if (count >= TAGLINE.length && typeTimer.current) {
        clearInterval(typeTimer.current);
        typeTimer.current = null;
      }
    }, 18);
  };
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setFieldFocused = (focused: boolean) => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    const run = () => {
      const config = {
        toValue: focused ? 1 : 0,
        duration: 600,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
      };
      Animated.parallel([
        Animated.timing(progress, { ...config, useNativeDriver: false }),
        Animated.timing(motion, { ...config, useNativeDriver: true }),
      ]).start();
      if (!focused) typeTagline();
    };
    // Delay blur so moving between fields doesn't flip the sheet back.
    if (focused) run();
    else blurTimer.current = setTimeout(run, 120);
  };
  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
      if (typeTimer.current) clearInterval(typeTimer.current);
    },
    [],
  );
  const heroRadius = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });
  const sheetRadius = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 28],
  });
  const taglineOpacity = motion.interpolate({
    inputRange: [0, 0.6],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const sheetShift = motion.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -64],
  });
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
        <HintContext.Provider value={{ openId, setOpenId, setFieldFocused }}>
          <View
            style={{ flexGrow: 1 }}
            onTouchStart={() => {
              if (openId) setOpenId(null);
            }}
          >
            <Animated.View
              style={[
                styles.hero,
                {
                  paddingTop: Math.max(insets.top, 16) + 12,
                  borderBottomLeftRadius: heroRadius,
                  borderBottomRightRadius: heroRadius,
                },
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
                <Animated.View style={{ opacity: taglineOpacity }}>
                  <Text style={styles.tagline}>
                    {TAGLINE.slice(0, typed)}
                    <Text style={{ opacity: 0 }}>{TAGLINE.slice(typed)}</Text>
                  </Text>
                </Animated.View>
              </View>
            </Animated.View>
            <Animated.View
              style={{ flexGrow: 1, transform: [{ translateY: sheetShift }] }}
            >
              <Animated.View
                style={[
                  styles.content,
                  {
                    paddingBottom: Math.max(insets.bottom, 24),
                    borderTopLeftRadius: sheetRadius,
                    borderTopRightRadius: sheetRadius,
                  },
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
              </Animated.View>
            </Animated.View>
          </View>
        </HintContext.Provider>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
