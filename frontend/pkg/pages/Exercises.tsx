import { useState } from "react";
import { Text, View } from "react-native";
import Screen from "../components/Screen";
import ActionButton from "../components/ActionButton";
import ExerciseBrowser from "../components/ExerciseBrowser";
import ExerciseGuide from "../components/ExerciseGuide";
import Sheet from "../components/Sheet";
import type { CatalogExercise } from "../global/home";
import { replacePage } from "../global/navigation";
import layout from "../css/Layout";

export default function Exercises() {
  const [selected, setSelected] = useState<CatalogExercise | null>(null);
  return (
    <Screen active="Plan">
      <View style={[layout.row, { alignItems: "flex-start" }]}>
        <View style={[layout.heading, { flex: 1 }]}>
          <Text accessibilityRole="header" style={layout.title}>
            Exercise library
          </Text>
          <Text style={layout.description}>
            Learn the technique and watch a demonstration.
          </Text>
        </View>
      </View>
      <ActionButton
        title="Back to your plan"
        onPress={() => replacePage("Plan")}
        secondary
      />
      <ExerciseBrowser onSelect={setSelected} />
      {selected ? (
        <Sheet title={selected.Name} onClose={() => setSelected(null)}>
          <ExerciseGuide exercise={selected} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
