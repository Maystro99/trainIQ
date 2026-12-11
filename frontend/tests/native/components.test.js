import React, { useState } from "react";
import { Modal, ScrollView, Text, TextInput } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import Sheet from "../../pkg/components/Sheet";
import WeightTrend from "../../pkg/components/WeightTrend";

test("Sheet keeps title, navigation and Close outside its scrolling content", () => {
  render(
    <Sheet
      title="Exercise details"
      onClose={jest.fn()}
      headerContent={<Text>Back to workout</Text>}
    >
      <Text>Long exercise instructions</Text>
    </Sheet>,
  );
  const scroll = screen.UNSAFE_getByType(ScrollView);
  const descendants = scroll
    .findAllByType(Text)
    .map((node) => node.props.children);
  expect(descendants).toContain("Long exercise instructions");
  expect(descendants).not.toContain("Exercise details");
  expect(descendants).not.toContain("Back to workout");
  expect(descendants).not.toContain("×");
});

test("Sheet blocks close button and iOS dismiss while saving, then allows dismissal", () => {
  const close = jest.fn();
  const { rerender } = render(
    <Sheet title="Workout" busy onClose={close}>
      <Text>Saving</Text>
    </Sheet>,
  );
  expect(screen.getByLabelText("Close")).toBeDisabled();
  fireEvent.press(screen.getByLabelText("Close"));
  fireEvent(screen.UNSAFE_getByType(Modal), "requestClose");
  expect(close).not.toHaveBeenCalled();
  rerender(
    <Sheet title="Workout" onClose={close}>
      <Text>Saved</Text>
    </Sheet>,
  );
  fireEvent(screen.UNSAFE_getByType(Modal), "requestClose");
  expect(close).toHaveBeenCalledTimes(1);
});

test("Sheet content changes preserve entered child state", () => {
  function Draft() {
    const [draft, setDraft] = useState("");
    return (
      <TextInput
        accessibilityLabel="Session draft"
        value={draft}
        onChangeText={setDraft}
      />
    );
  }
  const { rerender } = render(
    <Sheet title="Session" contentKey="session" onClose={jest.fn()}>
      <Draft />
    </Sheet>,
  );
  fireEvent.changeText(screen.getByLabelText("Session draft"), "12");
  rerender(
    <Sheet title="Session" contentKey="library" onClose={jest.fn()}>
      <Draft />
    </Sheet>,
  );
  expect(screen.getByLabelText("Session draft")).toHaveProp("value", "12");
});

test("Weight trend handles no records and one check-in without invalid coordinates", () => {
  const { rerender } = render(<WeightTrend points={[]} target={70} />);
  expect(
    screen.getByText("Your trend starts with a check-in."),
  ).toBeOnTheScreen();
  rerender(
    <WeightTrend
      points={[{ ID: 1, Weight: 75, LogDate: "2026-10-22" }]}
      target={70}
    />,
  );
  const chart = screen.getByLabelText("Weight trend in kilograms");
  fireEvent(chart, "layout", {
    nativeEvent: { layout: { width: 300, height: 160 } },
  });
  fireEvent(chart, "accessibilityAction", {
    nativeEvent: { actionName: "decrement" },
  });
  expect(
    screen.getByLabelText("Weight trend in kilograms"),
  ).toHaveAccessibilityValue({ min: 1, max: 1, now: 1 });
});

test("Weight trend supports tapping points and clamps accessible adjustments at both ends", () => {
  render(
    <WeightTrend
      points={[
        { ID: 1, Weight: 80, LogDate: "2026-10-20" },
        { ID: 2, Weight: 78, LogDate: "2026-10-22" },
      ]}
      target={70}
    />,
  );
  const chart = screen.getByLabelText("Weight trend in kilograms");
  fireEvent(chart, "layout", {
    nativeEvent: { layout: { width: 300, height: 160 } },
  });
  fireEvent.press(chart, { nativeEvent: { locationX: 8 } });
  expect(
    screen.getByLabelText("Weight trend in kilograms"),
  ).toHaveAccessibilityValue({ now: 1 });
  fireEvent(chart, "accessibilityAction", {
    nativeEvent: { actionName: "decrement" },
  });
  expect(
    screen.getByLabelText("Weight trend in kilograms"),
  ).toHaveAccessibilityValue({ now: 1 });
  for (let n = 0; n < 3; n++)
    fireEvent(chart, "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
  expect(
    screen.getByLabelText("Weight trend in kilograms"),
  ).toHaveAccessibilityValue({ now: 2 });
});

test("Weight trend spreads same-day check-ins across the chart", () => {
  render(
    <WeightTrend
      points={[
        { ID: 1, Weight: 80, LogDate: "2026-10-22" },
        { ID: 2, Weight: 79, LogDate: "2026-10-22" },
      ]}
      target={70}
    />,
  );
  const chart = screen.getByLabelText("Weight trend in kilograms");
  fireEvent(chart, "layout", {
    nativeEvent: { layout: { width: 300, height: 160 } },
  });
  // Tapping each edge selects a different check-in.
  fireEvent.press(chart, { nativeEvent: { locationX: 8 } });
  expect(
    screen.getByLabelText("Weight trend in kilograms"),
  ).toHaveAccessibilityValue({ now: 1 });
  fireEvent.press(chart, { nativeEvent: { locationX: 292 } });
  expect(
    screen.getByLabelText("Weight trend in kilograms"),
  ).toHaveAccessibilityValue({ now: 2 });
});
