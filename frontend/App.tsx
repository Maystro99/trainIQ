import { useState } from "react";
import { View, Text } from "react-native";
import Register from "./pkg/auth/register";
import Login from "./pkg/auth/login";
import Profile from "./pkg/user/profile";

export default function App() {
  const [screen, setScreen] = useState<
    "login" | "register" | "profile" | "home"
  >("login"); //! must be at the first login page

  if (screen === "register") {
    return (
      <Register
        onSwitch={() => setScreen("login")}
        onSuccess={() => setScreen("profile")}
      />
    );
  }

  if (screen === "profile") {
    return <Profile onSuccess={() => setScreen("home")} />;
  }

  if (screen === "home") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Text>Home</Text>
      </View>
    );
  }

  return (
    <Login
      onSwitch={() => setScreen("register")}
      onSuccess={() => setScreen("home")}
    />
  );
}
