import { useEffect, useRef, type ComponentRef } from "react";
import { Animated, View } from "react-native";
import { colors } from "../css/theme";
import {
  registerBrandMeasurer,
  setBrandTarget,
  useBrandHidden,
} from "../global/brand";

export const BASE = 128;

type Paint = string | Animated.AnimatedInterpolation<string>;

// The dumbbell glyph, drawn at BASE size and scaled by its container.
export function Dumbbell({ color }: { color: Paint }) {
  const plate = (height: number, width: number) => (
    <Animated.View
      style={{
        width,
        height,
        borderRadius: 4,
        backgroundColor: color,
      }}
    />
  );
  return (
    <View
      style={{
        width: BASE,
        height: BASE,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
      }}
    >
      {plate(28, 8)}
      {plate(44, 10)}
      <Animated.View
        style={{
          width: 22,
          height: 6,
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
      {plate(44, 10)}
      {plate(28, 8)}
    </View>
  );
}

// Brand tile used in the headers. `light` is a white tile for blue heroes.
export default function BrandMark({
  size,
  light = false,
}: {
  size: number;
  light?: boolean;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const hidden = useBrandHidden();
  const measure = () =>
    ref.current?.measureInWindow((x, y, width) => {
      if (width > 0) setBrandTarget({ x, y, size: width, light });
    });
  useEffect(
    () =>
      registerBrandMeasurer((done) => {
        if (!ref.current) return done(null);
        ref.current.measureInWindow((x, y, width) =>
          done(width > 0 ? { x, y, size: width, light } : null),
        );
      }),
    [light],
  );
  const offset = (size - BASE) / 2;
  return (
    <View
      ref={ref}
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        backgroundColor: light ? colors.surface : colors.primary,
        overflow: "hidden",
        opacity: hidden ? 0 : 1,
      }}
    >
      <View
        style={{
          position: "absolute",
          left: offset,
          top: offset,
          transform: [{ scale: size / BASE }],
        }}
      >
        <Dumbbell color={light ? colors.primary : colors.surface} />
      </View>
    </View>
  );
}
