import { Button, Text, TextInput, View } from "react-native";
import { navigatePage, replacePage } from "../global/navigation";
import { useState } from "react";
import { API } from "../api/general";
import { showError } from "../errors/errorService";
import { IsValidAuth, NormalizeAuthField } from "../validators/auth";

const Register = () => {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const sendData = async () => {
    const normalizedUsername = NormalizeAuthField(username);
    const normalizedEmail = NormalizeAuthField(email);
    if (!IsValidAuth(normalizedUsername, normalizedEmail, password)) return;
    try {
      await API("/register", "POST", {
        username: normalizedUsername,
        email: normalizedEmail,
        password,
      });
      navigatePage("Verify", { email: normalizedEmail });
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
