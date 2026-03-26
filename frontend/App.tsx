import { useState } from "react";
import Register from "./pkg/auth/register";
import Login from "./pkg/auth/login";

export default function App() {
  const [screen, setScreen] = useState<"login" | "register">("login");

  if (screen === "register") {
    return <Register onSwitch={() => setScreen("login")} />;
  }

  return <Login onSwitch={() => setScreen("register")} />;
}
