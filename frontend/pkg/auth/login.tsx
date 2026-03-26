import { useState } from "react";
import {
  View,
  TextInput,
  Button,
  Alert,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import { styles } from "../styles/auth";
import { post } from "../request/requests";
import { API } from "../global/variables";
type LoginProps = {
  onSwitch: () => void;
  onSuccess: () => void;
};

const Login = ({ onSwitch, onSuccess }: LoginProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const sendData = async () => {
    if (!username || !password) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }
    const body = { username, password };
    const response = await post(API + "/login", body);
    if (response.ok && response.status === 200) onSuccess();
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.container}>
        <TextInput
          placeholder="username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={Keyboard.dismiss}
          style={styles.textInput}
        ></TextInput>
        <TextInput
          placeholder="password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={true}
          returnKeyType="done"
          blurOnSubmit
          onSubmitEditing={Keyboard.dismiss}
          style={styles.textInput}
        ></TextInput>
        <View style={styles.buttonContainer}>
          <Button title="Login" onPress={sendData} />
          <Button title="Register" onPress={onSwitch} />
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
};

export default Login;
