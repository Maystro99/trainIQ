import React, { useRef, useState } from "react";
import {
  View,
  TextInput,
  Button,
  Alert,
  Keyboard,
  TouchableWithoutFeedback,
} from "react-native";
import { API } from "../global/variables";
import { post } from "../request/requests";
import { styles } from "../styles/auth";
import { IsValidAuth } from "../validators/auth";
type RegisterProps = {
  onSwitch: () => void;
  onSuccess: () => void;
};
const Register = ({ onSwitch, onSuccess }: RegisterProps) => {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const usernameRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const sendData = async () => {
    if (!email || !username || !password) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }
    if (!IsValidAuth(username, email, password)) return;
    const body = { email, username, password };
    const response = await post(API + "/register", body);
    if (response.ok && response.status === 200) onSuccess();
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.container}>
        <TextInput
          placeholder="email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => usernameRef.current?.focus()}
          style={styles.textInput}
        ></TextInput>
        <TextInput
          ref={usernameRef}
          placeholder="username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          returnKeyType="next"
          blurOnSubmit={false}
          onSubmitEditing={() => passwordRef.current?.focus()}
          style={styles.textInput}
        ></TextInput>
        <TextInput
          ref={passwordRef}
          placeholder="password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={true}
          returnKeyType="send"
          blurOnSubmit
          onSubmitEditing={() => {
            Keyboard.dismiss();
            sendData();
          }}
          style={styles.textInput}
        ></TextInput>
        <View style={styles.buttonContainer}>
          <Button title="Register" onPress={sendData} />
          <Button title="Login" onPress={onSwitch} />
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
};

export default Register;
