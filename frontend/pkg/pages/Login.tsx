import { useState } from "react";
import { Button, Text, TextInput, View } from "react-native";
import { API } from "../api/general";
import { showError } from "../errors/errorService";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../App";
import { replacePage } from "../global/navigation";

const Login = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const sendData = async () => {
    try {
      const data = await API("/login", "POST", {
        username,
        password,
      });
      replacePage("Home");
    } catch (error) {
      showError(error);
    }
  };
  return (
    <View>
      <TextInput
        placeholder="Username"
        value={username}
        onChangeText={setUsername}
      ></TextInput>
      <TextInput
        secureTextEntry
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
      ></TextInput>
      <Button title="Login" onPress={sendData} />
      <Button title="Register" onPress={() => replacePage("Register")} />
    </View>
  );
};
export default Login;
