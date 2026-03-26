import { useState } from "react";
import { View, TextInput, Button, Alert } from "react-native";
import { styles } from "../styles/auth";
import { post } from "../request/requests";
import { API } from "../global/variables";
type LoginProps = {
  onSwitch: () => void;
};

const Login = ({ onSwitch }: LoginProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const sendData = async () => {
    if (!username || !password) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }
    const body = { username, password };
    await post(API + "/login", body);
  };

  return (
    <View style={styles.container}>
      <TextInput
        placeholder="username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        style={styles.textInput}
      ></TextInput>
      <TextInput
        placeholder="password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={true}
        style={styles.textInput}
      ></TextInput>
      <View style={styles.buttonContainer}>
        <Button title="Login" onPress={sendData} />
        <Button title="Register" onPress={onSwitch} />
      </View>
    </View>
  );
};

export default Login;
