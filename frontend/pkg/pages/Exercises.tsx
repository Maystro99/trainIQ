import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Screen from "../components/Screen";
import ExerciseBrowser from "../components/ExerciseBrowser";
import ExerciseGuide from "../components/ExerciseGuide";
import Sheet from "../components/Sheet";
import type { CatalogExercise } from "../global/home";
import { replacePage } from "../global/navigation";
import layout from "../css/Layout";
import lib from "../css/ExerciseLibrary";

export default function Exercises() {
  const [selected, setSelected] = useState<CatalogExercise | null>(null);
  return (
    <Screen active="Plan">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to your plan"
        onPress={() => replacePage("Plan")}
        style={lib.back}
      >
        <Text style={lib.backText}>‹ Your plan</Text>
      </Pressable>
      <View style={[layout.row, { alignItems: "flex-start" }]}>
        <View style={[layout.heading, { flex: 1 }]}>
          <Text accessibilityRole="header" style={layout.title}>
            Exercise library
          </Text>
          <Text style={layout.description}>
            Browse by muscle group, then tap an exercise for technique and a
            demo.
          </Text>
        </View>
      </View>
      <ExerciseBrowser onSelect={setSelected} />
      {selected ? (
        <Sheet title={selected.Name} onClose={() => setSelected(null)}>
          <ExerciseGuide exercise={selected} />
        </Sheet>
      ) : null}
    </Screen>
  );
}
