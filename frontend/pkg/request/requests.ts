import { Alert } from "react-native";

type PostResult = {
  ok: boolean;
  status: number;
  raw: string;
};

export const post = async (api: string, body: unknown): Promise<PostResult> => {
  const response = await fetch(api, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const raw = await response.text();
  if (!response.ok) {
    Alert.alert(raw);
  }
  return { ok: response.ok, status: response.status, raw };
};
