import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useHeaderHeight } from "@react-navigation/elements";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API } from "../api/general";
import { showError } from "../errors/errorService";
import { replacePage } from "../global/navigation";
import {
  activityLevels,
  profilePayload,
  validateProfile,
  type ProfileErrors,
  type ProfileForm,
} from "../validators/profile";

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled: boolean;
};

const steps: {
  title: string;
  description: string;
  fields: (keyof ProfileForm)[];
}[] = [
  {
    title: "About you",
    description: "Start with a few details about yourself.",
    fields: ["age", "gender"],
  },
  {
    title: "Your measurements",
    description: "Add your current measurements to personalize your plan.",
    fields: ["height", "weight", "body_fat"],
  },
  {
    title: "Your goal",
    description: "Tell us what you want to work toward.",
    fields: ["goal", "target_weight"],
  },
  {
    title: "Your training",
    description: "Choose where and how often you want to train.",
    fields: ["place", "activity_level", "training_days"],
  },
];

function NumberField({
  label,
  value,
  onChange,
  error,
  disabled,
  wholeNumber = false,
  placeholder,
}: FieldProps & { wholeNumber?: boolean; placeholder: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error}
        style={[styles.input, error ? styles.invalid : undefined]}
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        keyboardType={wholeNumber ? "number-pad" : "decimal-pad"}
        placeholder={placeholder}
        placeholderTextColor="#6b7280"
      />
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function SelectField({
  label,
  value,
  onChange,
  error,
  disabled,
  options,
}: FieldProps & { options: { value: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? "Select an option" }}
        accessibilityHint={error ?? "Opens the available options"}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        style={[
          styles.input,
          styles.select,
          error ? styles.invalid : undefined,
        ]}
      >
        <Text style={[styles.selectedText, !selected && styles.placeholder]}>
          {selected?.label ?? "Select an option"}
        </Text>
        <Text style={styles.chevron} importantForAccessibility="no">
          ⌄
        </Text>
      </Pressable>
      {open ? (
        <Modal
          visible
          transparent
          animationType="fade"
          accessibilityLabel={label}
          onRequestClose={() => setOpen(false)}
        >
          <View style={styles.modalOverlay}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss options"
              onPress={() => setOpen(false)}
              style={StyleSheet.absoluteFill}
            />
            <View
              style={styles.optionSheet}
              accessibilityViewIsModal
            >
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                {label}
              </Text>
              <ScrollView
                style={styles.optionList}
                keyboardShouldPersistTaps="handled"
              >
                {options.map((option) => (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: option.value === value }}
                    onPress={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      (option.value === value || pressed) &&
                        styles.selectedOption,
                    ]}
                  >
                    <Text style={styles.optionText}>{option.label}</Text>
                    {option.value === value ? (
                      <Text style={styles.checkmark}>✓</Text>
                    ) : null}
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(false)}
                style={styles.cancelButton}
              >
                <Text style={styles.backText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const CreateProfile = () => {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const [form, setForm] = useState<ProfileForm>({
    age: "",
    gender: "",
    height: "",
    weight: "",
    body_fat: "",
    target_weight: "",
    goal: "",
    activity_level: "moderate",
    training_days: "3",
    place: "gym",
  });
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const submitting = useRef(false);
  const currentStep = steps[step];
  const lastStep = step === steps.length - 1;
  const activity = activityLevels.find(
    ({ value }) => value === form.activity_level,
  );

  const updateField = (field: keyof ProfileForm, value: string) => {
    setForm((current) => {
      if (field === "activity_level") {
        const days =
          activityLevels.find((level) => level.value === value)?.days ?? [];
        return {
          ...current,
          activity_level: value,
          training_days:
            days.includes(Number(current.training_days)) &&
            current.training_days !== ""
              ? current.training_days
              : String(days[0] ?? ""),
        };
      }
      return { ...current, [field]: value };
    });
    setErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === "activity_level" ? { training_days: undefined } : {}),
    }));
  };

  const fieldProps = (field: keyof ProfileForm, label: string): FieldProps => ({
    label,
    value: form[field],
    onChange: (value) => updateField(field, value),
    error: errors[field],
    disabled: saving,
  });

  const goToStep = (next: number) => {
    Keyboard.dismiss();
    setStep(next);
    setErrors({});
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const next = () => {
    const allErrors = validateProfile(form);
    const stepErrors: ProfileErrors = {};
    for (const field of currentStep.fields) {
      if (allErrors[field]) stepErrors[field] = allErrors[field];
    }
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length) return;
    goToStep(step + 1);
  };

  const submit = async () => {
    if (submitting.current) return;
    const nextErrors = validateProfile(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const invalidStep = steps.findIndex((item) =>
        item.fields.some((field) => nextErrors[field]),
      );
      setStep(invalidStep);
      scroll.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      await API("/profile", "POST", profilePayload(form));
      replacePage("Home");
    } catch (error) {
      showError(error);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        <View style={styles.form}>
          <Text style={styles.eyebrow}>BUILD YOUR PROFILE</Text>
          <Text accessibilityLiveRegion="polite" style={styles.stepCount}>
            Step {step + 1} of {steps.length}
          </Text>
          <View style={styles.progress}>
            {steps.map((item, index) => (
              <View
                key={item.title}
                style={[
                  styles.progressSegment,
                  index <= step && styles.progressActive,
                ]}
              />
            ))}
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            {currentStep.title}
          </Text>
          <Text style={styles.description}>
            {currentStep.description} All fields are required.
          </Text>

          {step === 0 ? (
            <View style={styles.card}>
              <NumberField
                {...fieldProps("age", "Age (years)")}
                wholeNumber
                placeholder="e.g. 25"
              />
              <SelectField
                {...fieldProps("gender", "Gender")}
                options={[
                  { value: "male", label: "Male" },
                  { value: "female", label: "Female" },
                ]}
              />
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.card}>
              <NumberField
                {...fieldProps("height", "Height (cm)")}
                placeholder="e.g. 175"
              />
              <NumberField
                {...fieldProps("weight", "Current weight (kg)")}
                placeholder="e.g. 75"
              />
              <NumberField
                {...fieldProps("body_fat", "Body fat (%)")}
                placeholder="e.g. 20"
              />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.card}>
              <SelectField
                {...fieldProps("goal", "Fitness goal")}
                options={[
                  { value: "weight_loss", label: "Lose weight" },
                  { value: "weight_gain", label: "Gain weight" },
                ]}
              />
              <NumberField
                {...fieldProps("target_weight", "Target weight (kg)")}
                placeholder="e.g. 70"
              />
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.card}>
              <SelectField
                {...fieldProps("place", "Training location")}
                options={[
                  { value: "gym", label: "Gym" },
                  { value: "home", label: "Home" },
                ]}
              />
              <SelectField
                {...fieldProps("activity_level", "Activity level")}
                options={activityLevels.map((level) => ({
                  value: level.value,
                  label: `${level.label} (${level.days.length === 1 ? level.days[0] : `${level.days[0]}–${level.days[level.days.length - 1]}`} days/week)`,
                }))}
              />
              <SelectField
                {...fieldProps("training_days", "Training days per week")}
                options={(activity?.days ?? []).map((day) => ({
                  value: String(day),
                  label: `${day} ${day === 1 ? "day" : "days"}`,
                }))}
              />
              <Text style={styles.hint}>
                Available training days depend on your activity level.
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {step > 0 ? (
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                accessibilityState={{ disabled: saving }}
                onPress={() => goToStep(step - 1)}
                style={({ pressed }) => [
                  styles.backButton,
                  (pressed || saving) && styles.buttonDimmed,
                ]}
              >
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                saving
                  ? "Creating profile"
                  : lastStep
                    ? "Create profile"
                    : "Next"
              }
              accessibilityState={{ disabled: saving, busy: saving }}
              disabled={saving}
              onPress={lastStep ? submit : next}
              style={({ pressed }) => [
                styles.button,
                (pressed || saving) && styles.buttonDimmed,
              ]}
            >
              {saving ? <ActivityIndicator color="#ffffff" /> : null}
              <Text style={styles.buttonText}>
                {saving
                  ? "Creating your profile…"
                  : lastStep
                    ? "Create profile"
                    : "Next"}
              </Text>
            </Pressable>
          </View>
          <Text accessibilityLiveRegion="polite" style={styles.footer}>
            {saving
              ? "Preparing your nutrition and workout plans."
              : "Your plan starts with you."}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f3f6fa" },
  content: { padding: 20, alignItems: "center" },
  form: { width: "100%", maxWidth: 560, gap: 16 },
  eyebrow: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  stepCount: { color: "#4b5563", fontSize: 14 },
  progress: { flexDirection: "row", gap: 8 },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#dbe2eb",
  },
  progressActive: { backgroundColor: "#2563eb" },
  title: { color: "#111827", fontSize: 30, fontWeight: "700" },
  description: {
    color: "#4b5563",
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 4,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  sectionTitle: { color: "#111827", fontSize: 20, fontWeight: "600" },
  field: { gap: 6 },
  label: { color: "#374151", fontSize: 14, fontWeight: "600" },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: "#111827",
    backgroundColor: "#ffffff",
    fontSize: 16,
  },
  select: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  selectedText: { color: "#111827", fontSize: 16, flex: 1 },
  placeholder: { color: "#6b7280" },
  chevron: { color: "#4b5563", fontSize: 20 },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "rgba(17, 24, 39, 0.45)",
  },
  optionSheet: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "80%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    gap: 16,
  },
  optionList: { flexGrow: 0, flexShrink: 1 },
  option: {
    minHeight: 52,
    borderRadius: 8,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  selectedOption: { backgroundColor: "#eff6ff" },
  optionText: { color: "#111827", fontSize: 16, flex: 1 },
  checkmark: { color: "#2563eb", fontSize: 18, fontWeight: "700" },
  cancelButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  invalid: { borderColor: "#b91c1c" },
  error: { color: "#b91c1c", fontSize: 13, lineHeight: 18 },
  hint: { color: "#6b7280", fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: "row", gap: 12 },
  backButton: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  backText: { color: "#2563eb", fontSize: 16, fontWeight: "600" },
  button: {
    flex: 1,
    minHeight: 52,
    backgroundColor: "#2563eb",
    borderRadius: 10,
    padding: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },
  buttonDimmed: { opacity: 0.65 },
  buttonText: { color: "#ffffff", fontWeight: "700", fontSize: 16 },
  footer: {
    color: "#6b7280",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
  },
});

export default CreateProfile;
