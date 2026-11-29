import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { colors } from "../css/theme";

const SPLASH_MS = 2200;

// Brand intro: the dumbbell pops in, lifts once, then the name fades up.
// Calls onDone after the animation so the app can start.
export default function SplashScreen({ onDone }: { onDone: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const name = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const run = Animated.sequence([
      Animated.spring(pop, {
        toValue: 1,
        friction: 5,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(lift, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(lift, {
          toValue: 0,
          duration: 280,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(name, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.delay(SPLASH_MS - 1500),
      Animated.timing(out, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]);
    run.start(({ finished }) => finished && onDone());
    return () => run.stop();
  }, [pop, lift, name, out, onDone]);

  const bell = {
    transform: [
      { scale: pop },
      {
        translateY: lift.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -14],
        }),
      },
    ],
  };
  return (
    <Animated.View style={[styles.root, { opacity: out }]}>
      <Animated.View style={[styles.tile, { opacity: pop }, bell]}>
        <View style={styles.dumbbell}>
          <View style={[styles.plate, styles.outer]} />
          <View style={[styles.plate, styles.inner]} />
          <View style={styles.bar} />
          <View style={[styles.plate, styles.inner]} />
          <View style={[styles.plate, styles.outer]} />
        </View>
      </Animated.View>
      <Animated.View
        style={{
          opacity: name,
          transform: [
            {
              translateY: name.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              }),
            },
          ],
        }}
      >
        <Text style={styles.title}>
          Train<Text style={styles.accent}>IQ</Text>
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    gap: 28,
  },
  tile: {
    width: 128,
    height: 128,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  dumbbell: { flexDirection: "row", alignItems: "center", gap: 3 },
  plate: { backgroundColor: "#fff", borderRadius: 4, width: 8 },
  outer: { height: 28 },
  inner: { height: 44, width: 10 },
  bar: { width: 22, height: 6, backgroundColor: "#fff", borderRadius: 2 },
  title: {
    fontSize: 36,
    fontWeight: "800",
    fontStyle: "italic",
    color: colors.text,
    letterSpacing: 0.5,
  },
  accent: { color: colors.primary },
});
