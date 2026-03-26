import {
  View,
  TextInput,
  Modal,
  Pressable,
  Text,
  Button,
  Alert,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import { styles } from "../styles/auth";
import { useState } from "react";
import { Picker } from "@react-native-picker/picker";
import { pickerStyles } from "../styles/profile";
import { post } from "../request/requests";
import { API } from "../global/variables";

type PickerOption = {
  label: string;
  value: string;
};

type PickerFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  setVisible: (visible: boolean) => void;
  options: PickerOption[];
};

const PickerField = ({
  label,
  value,
  onChange,
  visible,
  setVisible,
  options,
}: PickerFieldProps) => (
  <>
    <Pressable onPress={() => setVisible(true)} style={styles.textInput}>
      <Text>{value || label}</Text>
    </Pressable>
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => setVisible(false)}
    >
      <Pressable
        onPress={() => setVisible(false)}
        style={pickerStyles.modalOverlay}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={pickerStyles.modalCard}
        >
          <Picker selectedValue={value} onValueChange={onChange}>
            {options.map((option) => (
              <Picker.Item
                key={option.value}
                label={option.label}
                value={option.value}
              ></Picker.Item>
            ))}
          </Picker>
          <Pressable
            onPress={() => setVisible(false)}
            style={pickerStyles.modalFooter}
          >
            <Text>Done</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  </>
);

type ProfileProps = {
  onSuccess: () => void;
};

const Profile = ({ onSuccess }: ProfileProps) => {
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [goal, setGoal] = useState("");
  //   const [activityLevel, setActivityLevel] = useState("");
  const [trainingDays, setTraining_days] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [showTrainingDays, setShowTrainingDays] = useState(false);
  const [showExperienceLevel, setShowExperienceLevel] = useState(false);

  const sendData = async () => {
    if (
      !age ||
      !gender ||
      !height ||
      !weight ||
      !targetWeight ||
      !goal ||
      !trainingDays ||
      !experienceLevel
    ) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }
    const body = {
      age,
      gender,
      height,
      weight,
      targetWeight,
      goal,
      trainingDays,
      experienceLevel,
    };
    const response = await post(API + "/profile", body);
    if (response.ok && response.status === 200) onSuccess();
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.container}>
        <TextInput
          placeholder="ege"
          value={age}
          onChangeText={setAge}
          keyboardType="numeric"
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={Keyboard.dismiss}
          style={styles.textInput}
        ></TextInput>
        <PickerField
          label="gender"
          value={gender}
          onChange={setGender}
          visible={showGenderPicker}
          setVisible={setShowGenderPicker}
          options={[
            { label: "male", value: "male" },
            { label: "female", value: "female" },
          ]}
        />
        <TextInput
          placeholder="height(cm)"
          value={height}
          onChangeText={setHeight}
          keyboardType="decimal-pad"
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={Keyboard.dismiss}
          style={styles.textInput}
        ></TextInput>
        <TextInput
          placeholder="weight(cm)"
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={Keyboard.dismiss}
          style={styles.textInput}
        ></TextInput>
        <TextInput
          placeholder="target weight(cm)"
          value={targetWeight}
          onChangeText={setTargetWeight}
          keyboardType="decimal-pad"
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={Keyboard.dismiss}
          style={styles.textInput}
        ></TextInput>
        <PickerField
          label="goal"
          value={goal}
          onChange={setGoal}
          visible={showGoalPicker}
          setVisible={setShowGoalPicker}
          options={[
            { label: "loss Weight", value: "loss Weight" },
            { label: "Muscle gain", value: "Muscle gain" },
          ]}
        />
        <PickerField
          label="training days"
          value={trainingDays}
          onChange={setTraining_days}
          visible={showTrainingDays}
          setVisible={setShowTrainingDays}
          options={[
            { label: "1", value: "1" },
            { label: "2", value: "2" },
            { label: "3", value: "3" },
            { label: "4", value: "4" },
            { label: "5", value: "5" },
            { label: "6", value: "6" },
            { label: "7", value: "7" },
          ]}
        />
        <PickerField
          label="experience level"
          value={experienceLevel}
          onChange={setExperienceLevel}
          visible={showExperienceLevel}
          setVisible={setShowExperienceLevel}
          options={[
            { label: "beginner", value: "beginner" },
            { label: "advanced", value: "advanced" },
          ]}
        />
        <View style={styles.buttonContainer}>
          <Button title="Continue" onPress={sendData} />
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
};

export default Profile;
