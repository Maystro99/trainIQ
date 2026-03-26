import React, { useState } from "react";
import { View, TextInput, Button, Alert } from "react-native";
import { API } from "../global/variables";
import { post } from "../request/requests";
import { styles } from "../styles/auth";

const Register = () => {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const sendData = async () => {
    if (!email || !username || !password) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }

    const body = { email, username, password };

    try {
      const response = await post(API + "/register", body);
      const raw = await response.text();

      console.log("API:", API);
      console.log("register raw response:", raw);

      if (!response.ok) {
        Alert.alert(
          "Request failed",
          raw || `Server returned status ${response.status}.`,
        );
        return;
      }

      Alert.alert("Connected", raw || "Backend responded successfully.");
    } catch (error) {
      console.log("register error:", error);
      Alert.alert(
        "Connection error",
        `Could not reach backend at ${API}. Make sure your phone and backend are on the same network.`,
      );
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        placeholder="email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        style={styles.textInput}
      ></TextInput>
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
        <Button title="Register" onPress={sendData} />
      </View>
    </View>
  );
};

export default Register;
