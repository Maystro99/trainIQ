const STATUS_ERRORS: Record<number, string> = {
  400: "Some of the information you entered isn't valid. Please check it and try again.",
  401: "You've been signed out. Please sign in again.",
  403: "You don't have permission to do that.",
  404: "We couldn't find that. It may have been removed.",
  405: "That action isn't available right now.",
  409: "That already exists. Try something different.",
  429: "You're doing that too quickly. Please wait a moment and try again.",
  500: "Something went wrong on our end. Please try again in a moment.",
  503: "TrainIQ is busy right now. Please try again in a few seconds.",
};

// Plain-language versions of messages the server sends for known situations.
const SERVER_MESSAGES: Record<string, string> = {
  "invalid verification code":
    "That code isn't right. Check your email and try again.",
  "verification code expired":
    "That code has expired. Tap “Resend code” to get a new one.",
  "too many attempts. please register again.":
    "Too many incorrect attempts. Please create your account again.",
  "no pending verification":
    "We couldn't find a sign-up waiting for this email. Please create your account again.",
  "verification is already in progress":
    "We're still checking your code. Please wait a moment.",
  "username or email already registered":
    "That username or email is already in use. Try signing in, or choose different details.",
  "wait 30 seconds before trying again":
    "Please wait 30 seconds before trying again.",
  "service temporarily unavailable": STATUS_ERRORS[503],
};

function serverMessage(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  for (const value of Object.values(error)) {
    if (typeof value === "string") {
      const known = SERVER_MESSAGES[value.trim().toLowerCase()];
      if (known) return known;
    }
  }
  return undefined;
}

export function FormatError(error: unknown, status?: number): string {
  if (error && typeof error === "object" && "Resend" in error) {
    if (status === 400 && error.Resend === "Please register again") {
      return "Your registration is no longer available. Please register again.";
    }
    if (status === 403 && error.Resend === "Wait 30 seconds to resend") {
      return "Please wait 30 seconds before requesting another code.";
    }
  }
  const known = serverMessage(error);
  if (known) return known;
  if (status && STATUS_ERRORS[status]) return STATUS_ERRORS[status];
  if (error instanceof Error)
    return error.message || "Something went wrong. Please try again.";
  if (typeof error === "string" && error.trim()) return error;
  if (Array.isArray(error))
    return error.map((value) => FormatError(value)).join("\n");
  if (error && typeof error === "object") {
    const values = Object.values(error).filter((value) => value != null);
    if (values.length)
      return values.map((value) => FormatError(value)).join("\n");
  }
  return "Something went wrong. Please try again.";
}
