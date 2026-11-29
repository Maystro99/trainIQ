import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { colors } from "../css/theme";
import { BASE, Dumbbell } from "./BrandMark";
import {
  getBrandTarget,
  measureBrandTarget,
  subscribeBrand,
} from "../global/brand";

const TARGET_WAIT_MS = 700;

// Brand intro. The dumbbell pops in and lifts once, the name fades up, then
// (once the app is ready) the icon flies to the header mark and takes its place.
export default function SplashScreen({
  ready,
  onDone,
}: {
  ready: boolean;
  onDone: () => void;
}) {
  const pop = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const name = useRef(new Animated.Value(0)).current;
  const fly = useRef(new Animated.Value(0)).current;
  const tile = useRef<ComponentRef<typeof Animated.View>>(null);
  const [introDone, setIntroDone] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    const intro = Animated.sequence([
      Animated.spring(pop, {
        toValue: 1,
        friction: 5,
        tension: 80,
        useNativeDriver: false,
      }),
      Animated.timing(lift, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(lift, {
        toValue: 0,
        duration: 280,
        easing: Easing.in(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(name, {
        toValue: 1,
        duration: 450,
        useNativeDriver: false,
      }),
      Animated.delay(350),
    ]);
    intro.start(({ finished }) => finished && setIntroDone(true));
    return () => intro.stop();
  }, [pop, lift, name]);

  const [dest, setDest] = useState<{
    dx: number;
    dy: number;
    scale: number;
    light: boolean;
  } | null>(null);

  useEffect(() => {
    if (!introDone || !ready || started.current) return;
    started.current = true;
    let waited: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe = () => {};
    const launch = () => {
      unsubscribe();
      if (waited) clearTimeout(waited);
      const finish = () => onDone();
      const fade = () =>
        Animated.timing(fly, {
          toValue: 1,
          duration: 350,
          useNativeDriver: false,
        }).start(finish);
      // Let safe-area insets and first layout settle, then measure live.
      setTimeout(() => {
        measureBrandTarget((target) => {
          if (!target || !tile.current) return fade();
          tile.current.measureInWindow((x, y, w) => {
            setDest({
              dx: target.x + target.size / 2 - (x + w / 2),
              dy: target.y + target.size / 2 - (y + w / 2),
              scale: target.size / w,
              light: target.light,
            });
            Animated.timing(fly, {
              toValue: 1,
              duration: 650,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: false,
            }).start(finish);
          });
        });
      }, 150);
    };
    if (getBrandTarget()) launch();
    else {
      unsubscribe = subscribeBrand(() => getBrandTarget() && launch());
      waited = setTimeout(launch, TARGET_WAIT_MS);
    }
    return () => {
      unsubscribe();
      if (waited) clearTimeout(waited);
    };
  }, [introDone, ready, fly, onDone]);

  const light = dest?.light ?? false;
  const tileColor = fly.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.primary, light ? colors.surface : colors.primary],
  });
  const glyphColor = fly.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.surface, light ? colors.primary : colors.surface],
  });
  const scale = dest?.scale ?? 1;
  const flying = !!dest;

  return (
    <View style={styles.root} pointerEvents="auto">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.bg,
          {
            opacity: fly.interpolate({
              inputRange: [0, flying ? 0.8 : 1],
              outputRange: [1, 0],
              extrapolate: "clamp",
            }),
          },
        ]}
      />
      <Animated.View
        ref={tile}
        collapsable={false}
        style={[
          styles.tile,
          {
            backgroundColor: tileColor,
            opacity: flying
              ? 1
              : Animated.multiply(
                  pop,
                  fly.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                ),
            elevation: fly.interpolate({
              inputRange: [0, 1],
              outputRange: [10, 0],
            }),
            shadowOpacity: fly.interpolate({
              inputRange: [0, 1],
              outputRange: [0.35, 0],
            }),
            transform: [
              {
                translateX: fly.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, dest?.dx ?? 0],
                }),
              },
              {
                translateY: Animated.add(
                  fly.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, dest?.dy ?? 0],
                  }),
                  lift.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -14],
                  }),
                ),
              },
              {
                scale: Animated.multiply(
                  pop,
                  fly.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, scale],
                  }),
                ),
              },
            ],
          },
        ]}
      >
        <Dumbbell color={glyphColor} />
      </Animated.View>
      <Animated.Text
        style={[
          styles.title,
          {
            opacity: Animated.multiply(
              name,
              fly.interpolate({
                inputRange: [0, 0.4],
                outputRange: [1, 0],
                extrapolate: "clamp",
              }),
            ),
            transform: [
              {
                translateY: name.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          },
        ]}
      >
        Train<Text style={styles.accent}>IQ</Text>
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    zIndex: 100,
    elevation: 100,
  },
  bg: { backgroundColor: colors.background },
  tile: {
    width: BASE,
    height: BASE,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.primary,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  title: {
    fontSize: 36,
    fontWeight: "800",
    fontStyle: "italic",
    color: colors.text,
    letterSpacing: 0.5,
  },
  accent: { color: colors.primary },
});
