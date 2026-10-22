import { API } from "./general";

export const CHAT_PAGE_SIZE = 10;
export const CHAT_MESSAGE_LIMIT = 2000;

export type ChatMessage = {
  id: number;
  sender: "user" | "assistant";
  message: string;
  created_at: string;
};

// Count Unicode code points, matching the backend's utf8.RuneCountInString.
export const messageLength = (message: string) => Array.from(message.trim()).length;

export function validMessage(message: string) {
  const trimmed = message.trim();
  return (
    messageLength(trimmed) <= CHAT_MESSAGE_LIMIT &&
    /[^\p{White_Space}\p{Cf}]/u.test(trimmed) &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ud800-\udfff]/u.test(trimmed)
  );
}

export async function fetchChatHistory(before?: number): Promise<ChatMessage[]> {
  const result = await API("/chat", "QUERY", {
    limit: CHAT_PAGE_SIZE,
    ...(before === undefined ? {} : { before }),
  });
  if (
    !Array.isArray(result?.Chatbot) ||
    !result.Chatbot.every(
      (item: ChatMessage) =>
        item && Number.isSafeInteger(item.id) && item.id > 0 &&
        (item.sender === "user" || item.sender === "assistant") &&
        typeof item.message === "string" &&
        typeof item.created_at === "string" &&
        Number.isFinite(Date.parse(item.created_at)),
    )
  ) {
    throw new Error("Your conversation couldn't be read. Please refresh it.");
  }
  return mergeMessages([], result.Chatbot);
}

export async function sendChatMessage(message: string): Promise<string> {
  if (!validMessage(message)) {
    throw new Error("Enter a message with 1–2,000 characters and no unsupported control characters.");
  }
  const result = await API("/chat", "POST", {
    message: message.trim(),
    // Read on every send so travel and daylight-saving changes are reflected.
    utc_offset_minutes: -new Date().getTimezoneOffset(),
  });
  if (typeof result?.Chatbot !== "string" || !result.Chatbot.trim()) {
    throw new Error("The coach returned an unexpected reply. Refresh your conversation to check whether it was saved.");
  }
  return result.Chatbot;
}

export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  return Array.from(new Map([...current, ...incoming].map((item) => [item.id, item])).values())
    .sort((a, b) => a.id - b.id);
}
