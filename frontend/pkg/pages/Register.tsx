import { Button, Text, TextInput, View } from "react-native";
import { navigatePage, replacePage } from "../global/navigation";
import { useState } from "react";
import { API } from "../api/general";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const sendData = async () => {
    try {
      const data = await API("/register", "POST", { username, email, password });
      navigatePage("Verify", { email });
    } catch (error) {
      console.log(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <View>
      <TextInput
        placeholder="Username"
        value={username}
        onChangeText={setUsername}
      />
      <TextInput
        keyboardType="email-address"
        autoCapitalize="none"
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        secureTextEntry
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
      />
      <Button title="Register" onPress={sendData} />
      <Button title="Login" onPress={() => replacePage("Login")} />
    </View>
  );
};

export default Register;
