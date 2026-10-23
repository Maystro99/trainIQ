import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { API, APIError } from "../api/general";
import { resetPage } from "../global/navigation";
import { validWeight } from "../global/home";
import styles from "../css/Home";
import layout from "../css/Layout";
import { colors } from "../css/theme";
import Sheet from "./Sheet";

export default function WeightCheckIn({
  onClose,
  onSaved,
  defaultNote = "Home check-in",
}: {
  onClose: () => void;
  onSaved: () => void;
  defaultNote?: string;
}) {
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  const save = async () => {
    if (submitting.current) return;
    if (!validWeight(weight)) {
      setError(
        "Enter a weight from 0.01 to 999.99 kg, with up to 2 decimal places.",
      );
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError("");
    try {
      await API(
        "/logs/weight",
        "POST",
        { weight: Number(weight), note: note.trim() || defaultNote },
        { reportErrors: false },
      );
      onSaved();
    } catch (reason) {
      if (reason instanceof APIError && reason.status === 401) {
        resetPage("Login");
        return;
      }
      setError(
        reason instanceof APIError &&
          [400, 403, 404, 413, 429].includes(reason.status)
          ? "Your check-in wasn't saved. Check the details and try again."
          : "We couldn't confirm that your check-in was saved. Check your weight history before submitting again.",
      );
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <Sheet title="Weight check-in" onClose={onClose} busy={saving} compact>
      <Text style={layout.description}>
        Small check-ins help you see the bigger picture.
      </Text>
      <View style={styles.field}>
        <Text style={layout.value}>Current weight (kg)</Text>
        <View style={styles.inputRow}>
          <TextInput
            accessibilityLabel="Current weight in kilograms"
            autoFocus
            keyboardType="decimal-pad"
            placeholder="e.g. 75.5"
            placeholderTextColor={colors.muted}
            value={weight}
            onChangeText={(value) => {
              setWeight(value);
              setError("");
            }}
            editable={!saving}
            style={[styles.input, { flex: 1 }]}
          />
          <Text style={styles.inputUnit}>kg</Text>
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={layout.error}>
            {error}
          </Text>
        ) : null}
      </View>
      <View style={styles.field}>
        <Text style={layout.value}>Note (optional)</Text>
        <TextInput
          accessibilityLabel="Check-in note, optional"
          placeholder="How are you feeling?"
          placeholderTextColor={colors.muted}
          value={note}
          onChangeText={setNote}
          editable={!saving}
          maxLength={1000}
          multiline
          style={[styles.input, { minHeight: 84, textAlignVertical: "top" }]}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: saving, disabled: saving }}
        disabled={saving}
        onPress={save}
        style={({ pressed }) => [
          layout.button,
          (pressed || saving) && layout.pressed,
        ]}
      >
        {saving ? <ActivityIndicator color={colors.surface} /> : null}
        <Text style={layout.buttonText}>
          {saving ? "Saving check-in…" : "Save check-in"}
        </Text>
      </Pressable>
    </Sheet>
  );
}
