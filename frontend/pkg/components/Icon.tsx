import { View, type ViewStyle } from "react-native";

export type IconName =
  | "home"
  | "plan"
  | "progress"
  | "coach"
  | "profile"
  | "weight"
  | "workout"
  | "eye"
  | "eyeOff";

// Small native shapes keep navigation icons consistent on Android, iOS, and web.
export default function Icon({
  name,
  color = "#2563eb",
}: {
  name: IconName;
  color?: string;
}) {
  const line = (style: ViewStyle) => (
    <View
      style={[
        { position: "absolute", borderColor: color, borderWidth: 1.8 },
        style,
      ]}
    />
  );
  return (
    <View
      style={{ width: 24, height: 24 }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {name === "home" ? (
        <>
          {line({
            width: 14,
            height: 14,
            top: 3,
            left: 5,
            transform: [{ rotate: "45deg" }],
            borderBottomWidth: 0,
            borderRightWidth: 0,
            borderRadius: 2,
          })}
          {line({
            width: 16,
            height: 13,
            top: 9,
            left: 4,
            borderTopWidth: 0,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
          })}
          {line({
            width: 5,
            height: 8,
            top: 14,
            left: 9.5,
            borderBottomWidth: 0,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          })}
        </>
      ) : null}
      {name === "plan" ? (
        <>
          {line({ width: 18, height: 19, top: 3, left: 3, borderRadius: 4 })}
          {line({ width: 16, top: 9, left: 4, borderBottomWidth: 0 })}
          {line({ height: 5, top: 1, left: 8, borderRightWidth: 0 })}
          {line({ height: 5, top: 1, left: 16, borderRightWidth: 0 })}
          {[7, 13].map((left) => (
            <View
              key={left}
              style={{
                position: "absolute",
                width: 3,
                height: 3,
                top: 14,
                left,
                backgroundColor: color,
                borderRadius: 1,
              }}
            />
          ))}
        </>
      ) : null}
      {name === "progress" ? (
        <>
          {[9, 15, 20].map((height, i) => (
            <View
              key={height}
              style={{
                position: "absolute",
                width: 4,
                height,
                bottom: 2,
                left: 3 + i * 7,
                backgroundColor: color,
                borderRadius: 2,
              }}
            />
          ))}
        </>
      ) : null}
      {name === "coach" ? (
        <>
          {line({ width: 20, height: 16, top: 3, left: 2, borderRadius: 5 })}
          {line({
            width: 6,
            height: 6,
            top: 16,
            left: 6,
            borderTopWidth: 0,
            borderRightWidth: 0,
            transform: [{ skewY: "-30deg" }],
          })}
          {[7, 14].map((left) => (
            <View
              key={left}
              style={{
                position: "absolute",
                width: 3,
                height: 3,
                top: 10,
                left,
                backgroundColor: color,
                borderRadius: 2,
              }}
            />
          ))}
        </>
      ) : null}
      {name === "profile" ? (
        <>
          {line({ width: 9, height: 9, top: 1, left: 7.5, borderRadius: 5 })}
          {line({
            width: 18,
            height: 10,
            top: 13,
            left: 3,
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
          })}
        </>
      ) : null}
      {name === "weight" ? (
        <>
          {line({ width: 20, height: 20, top: 2, left: 2, borderRadius: 5 })}
          {line({ width: 10, height: 7, top: 6, left: 7, borderRadius: 5 })}
          {line({
            height: 4,
            top: 7,
            left: 12,
            transform: [{ rotate: "25deg" }],
            borderRightWidth: 0,
          })}
        </>
      ) : null}
      {name === "workout" ? (
        <>
          {line({ width: 18, top: 11, left: 3, borderBottomWidth: 0 })}
          {[3, 17].map((left) => (
            <View
              key={left}
              style={{
                position: "absolute",
                width: 4,
                height: 14,
                top: 5,
                left,
                backgroundColor: color,
                borderRadius: 2,
              }}
            />
          ))}
        </>
      ) : null}
      {name === "eye" || name === "eyeOff" ? (
        <>
          {line({
            width: 22,
            height: 14,
            top: 5,
            left: 1,
            borderRadius: 11,
          })}
          <View
            style={{
              position: "absolute",
              width: 6,
              height: 6,
              top: 9,
              left: 9,
              borderRadius: 3,
              backgroundColor: color,
            }}
          />
          {name === "eyeOff"
            ? line({
                width: 26,
                top: 11,
                left: -1,
                borderBottomWidth: 0,
                transform: [{ rotate: "-40deg" }],
              })
            : null}
        </>
      ) : null}
    </View>
  );
}
