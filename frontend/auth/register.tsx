import React, { useState } from "react";
import { StyleSheet, View, TextInput, Button, Alert, Text } from "react-native";

const Register = () => {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const sendData = async () => {
    if (!email || !username || !password) {
      Alert.alert("Missing fields", "Please fill in all fields.");
      return;
    }

    setIsSubmitting(true);
    setStatusMessage("Submitting...");

    try {
      const body = { email, username, password };
      const response = await fetch("http://localhost:8080/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const rawData = await response.text();
      let parsedData: string | { message?: string } = rawData;

      try {
        parsedData = JSON.parse(rawData);
      } catch {
        // Keep plain text responses as-is.
      }

      const message =
        typeof parsedData === "string"
          ? parsedData
          : parsedData.message || "Request completed.";

      if (response.ok) {
        setStatusMessage(message);
        Alert.alert("Success", message);
      } else {
        setStatusMessage(message);
        Alert.alert("Error", message);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? `${error.message}. If you are testing on a phone/emulator, "localhost" usually does not reach your backend.`
          : 'Request failed. If you are testing on a phone/emulator, "localhost" usually does not reach your backend.';

      setStatusMessage(message);
      Alert.alert("Network error", message);
    } finally {
      setIsSubmitting(false);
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
        <Button
          title={isSubmitting ? "Submitting..." : "Submit"}
          onPress={sendData}
          disabled={isSubmitting}
        />
      </View>
      {statusMessage ? (
        <Text style={styles.statusText}>{statusMessage}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  textInput: { borderWidth: 1, marginBottom: 10, padding: 8, width: "100%" },
  buttonContainer: {
    width: "100%",
    marginTop: 8,
  },
  statusText: {
    marginTop: 16,
    textAlign: "center",
    color: "#333",
  },
});

export default Register;
