import { useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { saveWorkout } from "../api/activity";
import { APIError } from "../api/general";
import { positiveInteger } from "../global/activity";
import { readable, type WorkoutDay } from "../global/home";
import { replacePage } from "../global/navigation";
import ActionButton from "./ActionButton";
import layout from "../css/Layout";
import styles from "../css/WorkoutDetails";

export default function WorkoutLogForm({
  day,
  onSaved,
  onBusy,
}: {
  day: WorkoutDay;
  onSaved: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const [duration, setDuration] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function save() {
    if (pending.current) return;
    if (!positiveInteger(duration)) {
      setError(
        "Enter your duration in whole minutes, from 1 to 2,147,483,647.",
      );
      return;
    }
    pending.current = true;
    setSaving(true);
    onBusy(true);
    setError("");
    try {
      await saveWorkout(day.ID, Number(duration), note);
      onSaved();
    } catch (reason) {
      if (reason instanceof APIError && reason.status === 401)
        replacePage("Login");
      else
        setError(
          reason instanceof APIError &&
            [400, 403, 404, 413, 429].includes(reason.status)
            ? "Your workout wasn't saved. Check the details and try again."
            : "We couldn't confirm that this workout was saved. Check your workout history before submitting again.",
        );
    } finally {
      pending.current = false;
      setSaving(false);
      onBusy(false);
    }
  }

  return (
    <>
      <Text style={layout.description}>
        {day.DayName} · {readable(day.FocusArea)}. This records a completed
        workout for today. The server assigns the date (UTC).
      </Text>
      <View style={styles.section}>
        <Text style={layout.value}>Duration (minutes)</Text>
        <TextInput
          accessibilityLabel="Workout duration in minutes"
          value={duration}
          onChangeText={setDuration}
          keyboardType="number-pad"
          placeholder="e.g. 45"
          editable={!saving}
          style={styles.input}
        />
        {error ? (
          <Text accessibilityRole="alert" style={layout.error}>
            {error}
          </Text>
        ) : null}
      </View>
      <View style={styles.section}>
        <Text style={layout.value}>Note (optional)</Text>
        <TextInput
          accessibilityLabel="Workout note"
          value={note}
          onChangeText={setNote}
          maxLength={1000}
          multiline
          placeholder="How did your session go?"
          editable={!saving}
          style={[styles.input, { minHeight: 84, textAlignVertical: "top" }]}
        />
      </View>
      <ActionButton
        title="Save completed workout"
        onPress={save}
        busy={saving}
      />
    </>
  );
}
