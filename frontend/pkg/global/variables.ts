import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 9090;

/*
 * Detects the IP of the machine running the dev server automatically,
 * so there is no need to run `ip a` and update this file when the IP changes.
 *  - Phone / emulator (Expo Go, dev build): Expo reports the host it was
 *    loaded from in `hostUri`, e.g. "10.1.206.156:8081" -> "10.1.206.156".
 *  - Web: use the hostname the page was opened from.
 *  - Fallback: localhost (Android emulator needs 10.0.2.2 for the host machine).
 */
function getHost(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return window.location.hostname || "localhost";
  }

  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as any).expoGoConfig?.debuggerHost ??
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    return hostUri.split(":")[0];
  }

  return Platform.OS === "android" ? "10.0.2.2" : "localhost";
}

export const API_URL = `http://${getHost()}:${API_PORT}/api`;
