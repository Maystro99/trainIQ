import { Alert } from "react-native";

export const post = async (api: string, body: unknown) => {
  const response = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const raw = await response.text();
  if (!response.ok) {
    Alert.alert(raw);
    return;
  }
  console.log(raw);
  return raw;
};
