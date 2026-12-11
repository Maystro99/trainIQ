import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { weightLabel, type WeightLog } from "../global/home";
import { progressDate } from "../global/progress";
import styles from "../css/Progress";
import layout from "../css/Layout";

export default function WeightTrend({
  points,
  target,
}: {
  points: WeightLog[];
  target: number;
}) {
  const [width, setWidth] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedIndex = Math.max(
    0,
    points.findIndex((point) => point.ID === selectedId),
  );
  const selected =
    selectedId !== null && points.some((point) => point.ID === selectedId)
      ? points[selectedIndex]
      : points[points.length - 1];
  const activeIndex = selected ? points.indexOf(selected) : 0;

  if (!selected)
    return (
      <View style={styles.section}>
        <Text style={layout.value}>Your trend starts with a check-in.</Text>
        <Text style={layout.description}>
          No weight check-ins in this period. Add one to start following your
          progress.
        </Text>
      </View>
    );

  const values = points.map((point) => point.Weight);
  const padding = Math.max(
    0.5,
    (Math.max(...values) - Math.min(...values)) * 0.2,
  );
  const min = Math.max(0, Math.min(...values) - padding);
  const max = Math.max(...values) + padding;
  // LogDate has no time of day, so same-day check-ins share that day's slot
  // evenly, in the order they were logged.
  const days = points.map((point) => point.LogDate.slice(0, 10));
  const times = days.map((day, index) => {
    const first = days.indexOf(day);
    const count = days.lastIndexOf(day) - first + 1;
    return Date.parse(day) + ((index - first) / count) * 86_400_000;
  });
  const firstTime = times[0];
  const lastTime = times[times.length - 1];
  const positions = points.map((point, index) => ({
    x:
      firstTime === lastTime
        ? width / 2
        : 8 +
          ((times[index] - firstTime) / (lastTime - firstTime)) *
            Math.max(1, width - 16),
    y: 8 + ((max - point.Weight) / (max - min)) * 144,
  }));

  return (
    <>
      <View style={styles.trendTop}>
        <View style={layout.heading}>
          <Text style={styles.trendValue}>
            {weightLabel(selected.Weight)} kg
          </Text>
          <Text style={styles.caption}>{progressDate(selected.LogDate)}</Text>
        </View>
        <Text style={styles.caption}>Target {weightLabel(target)} kg</Text>
      </View>
      <View style={styles.chartRow}>
        <View style={styles.axis}>
          {[max, (max + min) / 2, min].map((value, index) => (
            <Text key={index} style={styles.axisText}>
              {value.toLocaleString(undefined, { maximumFractionDigits: 1 })}
            </Text>
          ))}
        </View>
        <Pressable
          style={styles.plot}
          onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
          accessibilityRole="adjustable"
          accessibilityLabel="Weight trend in kilograms"
          aria-valuemin={1}
          aria-valuemax={points.length}
          aria-valuenow={activeIndex + 1}
          aria-valuetext={`${weightLabel(selected.Weight)} kilograms, ${progressDate(selected.LogDate)}`}
          accessibilityHint="Tap to inspect a check-in, or adjust to move between check-ins."
          accessibilityValue={{
            min: 1,
            max: points.length,
            now: activeIndex + 1,
            text: `${weightLabel(selected.Weight)} kilograms, ${progressDate(selected.LogDate)}`,
          }}
          accessibilityActions={[
            { name: "increment", label: "Next check-in" },
            { name: "decrement", label: "Previous check-in" },
          ]}
          onAccessibilityAction={({ nativeEvent }) => {
            const change = nativeEvent.actionName === "increment" ? 1 : -1;
            setSelectedId(
              points[
                Math.max(0, Math.min(points.length - 1, activeIndex + change))
              ].ID,
            );
          }}
          onPress={({ nativeEvent }) => {
            const x = nativeEvent.locationX;
            let closest = 0;
            positions.forEach((point, index) => {
              if (Math.abs(point.x - x) < Math.abs(positions[closest].x - x))
                closest = index;
            });
            setSelectedId(points[closest].ID);
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
            }}
          >
            {[8, 80, 152].map((top) => (
              <View key={top} style={[styles.grid, { top }]} />
            ))}
            {width > 0
              ? positions.slice(1).map((point, index) => {
                  const previous = positions[index];
                  const length = Math.hypot(
                    point.x - previous.x,
                    point.y - previous.y,
                  );
                  const angle = Math.atan2(
                    point.y - previous.y,
                    point.x - previous.x,
                  );
                  return (
                    <View
                      key={points[index + 1].ID}
                      style={[
                        styles.line,
                        {
                          left: (previous.x + point.x - length) / 2,
                          top: (previous.y + point.y) / 2 - 1,
                          width: length,
                          transform: [{ rotate: `${angle}rad` }],
                        },
                      ]}
                    />
                  );
                })
              : null}
            <View style={[styles.guide, { left: positions[activeIndex].x }]} />
            {positions.map((point, index) => (
              <View
                key={points[index].ID}
                style={[
                  styles.point,
                  index === activeIndex && styles.selectedPoint,
                  {
                    left: point.x - (index === activeIndex ? 6 : 3),
                    top: point.y - (index === activeIndex ? 6 : 3),
                  },
                ]}
              />
            ))}
          </View>
        </Pressable>
      </View>
      <View style={styles.chartDates}>
        <Text style={styles.caption}>{progressDate(points[0].LogDate)}</Text>
        {days[0] !== days[days.length - 1] ? (
          <Text style={styles.caption}>
            {progressDate(points[points.length - 1].LogDate)}
          </Text>
        ) : null}
      </View>
      <Text style={styles.caption}>
        Values in kg.{" "}
        {points.length === 1
          ? "Only one check-in in this period, so no trend line is drawn. "
          : ""}
        Tap the chart to inspect a check-in.
      </Text>
    </>
  );
}
