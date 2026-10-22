import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react-native";
import ActivityHistory from "../../pkg/components/ActivityHistory";
import WorkoutDetails from "../../pkg/components/WorkoutDetails";
import { createAPI, deferred } from "./fixture";

const labels = {
  weights: "Weights",
  workouts: "Workouts",
  sets: "Exercise sets",
};
const originalFetch = global.fetch;
let api;
let errors;

beforeEach(() => {
  api = createAPI({ loggedIn: true });
  global.fetch = api.fetch;
  errors = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

async function loaded(kind) {
  if (kind === "weights") await screen.findByText("Check-in 0");
  if (kind === "workouts") await screen.findByText("First session");
  if (kind === "sets")
    await screen.findByRole("button", {
      name: /^Open .*Set 1 · 10 reps · 20 kg/,
    });
}

test.each([
  ["weights", "workouts"],
  ["weights", "sets"],
  ["workouts", "weights"],
  ["workouts", "sets"],
  ["sets", "weights"],
  ["sets", "workouts"],
])(
  "switching loaded history from %s to %s does not render the previous record type",
  async (from, to) => {
    render(<ActivityHistory initialKind={from} onClose={jest.fn()} />);
    await loaded(from);
    fireEvent.press(screen.getByRole("button", { name: labels[to] }));
    await loaded(to);
    expect(errors).not.toHaveBeenCalled();
    expect(api.state.unexpected).toEqual([]);
  },
);

test("a delayed older weight page cannot replace exercise sets after switching tabs", async () => {
  render(<ActivityHistory onClose={jest.fn()} />);
  await loaded("weights");
  const request = deferred();
  api.state.rules.push({
    route: "/logs/weight",
    match: { before: 241 },
    wait: request.promise,
  });
  fireEvent.press(screen.getByRole("button", { name: "Load earlier records" }));
  fireEvent.press(screen.getByRole("button", { name: "Workouts" }));
  await loaded("workouts");
  fireEvent.press(screen.getByRole("button", { name: "Exercise sets" }));
  await loaded("sets");
  await act(async () => request.resolve());
  expect(screen.queryByText("Check-in 19")).toBeNull();
  await loaded("sets");
  expect(errors).not.toHaveBeenCalled();
});

test("loaded workout and exercise-set tabs can open details and their parent session", async () => {
  render(<ActivityHistory onClose={jest.fn()} />);
  await loaded("weights");
  fireEvent.press(screen.getByRole("button", { name: "Workouts" }));
  await loaded("workouts");
  fireEvent.press(
    screen.getByRole("button", { name: /^Open 30 minute workout/ }),
  );
  await screen.findByText("Recorded exercise sets");
  fireEvent.press(screen.getByRole("button", { name: "Back to history" }));
  await loaded("workouts");
  fireEvent.press(screen.getByRole("button", { name: "Exercise sets" }));
  await loaded("sets");
  fireEvent.press(
    screen.getByRole("button", { name: /^Open .*Set 1 · 10 reps · 20 kg/ }),
  );
  fireEvent.press(
    await screen.findByRole("button", { name: "Open workout session" }),
  );
  await screen.findByText("Recorded exercise sets");
  expect(errors).not.toHaveBeenCalled();
});

test.each([
  ["weights", 250, "Your note"],
  ["workouts", 500, "Recorded exercise sets"],
  ["sets", 600, "Open workout session"],
])(
  "Close dismisses %s details instead of acting as Back",
  async (kind, id, ready) => {
    const close = jest.fn();
    render(
      <ActivityHistory initialKind={kind} initialId={id} onClose={close} />,
    );
    await screen.findByText(ready);
    fireEvent.press(screen.getByLabelText("Close"));
    expect(close).toHaveBeenCalledTimes(1);
  },
);

test("Back returns to history without dismissing the dialog", async () => {
  const close = jest.fn();
  render(
    <ActivityHistory initialKind="sets" initialId={600} onClose={close} />,
  );
  await screen.findByText("Open workout session");
  fireEvent.press(screen.getByRole("button", { name: "Back to history" }));
  await loaded("sets");
  expect(close).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText("Close"));
  expect(close).toHaveBeenCalledTimes(1);
});

test.each(["exercise guide", "saved session"])(
  "Close dismisses workout details from the %s",
  async (view) => {
    const close = jest.fn();
    render(<WorkoutDetails day={api.state.days[0]} onClose={close} />);
    if (view === "exercise guide") {
      fireEvent.press(
        await screen.findByLabelText(
          "View Barbell Bench Press instructions and video",
        ),
      );
      await screen.findByText("IN YOUR WORKOUT");
    } else {
      fireEvent.press(
        screen.getByRole("button", { name: "View this workout's history" }),
      );
      fireEvent.press(
        await screen.findByRole("button", { name: /^Open 30 minute workout/ }),
      );
      await screen.findByText("Recorded exercise sets");
    }
    fireEvent.press(screen.getByLabelText("Close"));
    expect(close).toHaveBeenCalledTimes(1);
  },
);
