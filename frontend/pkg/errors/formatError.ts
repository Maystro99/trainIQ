const STATUS_ERRORS: Record<number, string> = {
  400: "The information you entered is invalid. Please check and try again.",
  401: "Your session has expired. Please sign in again.",
  403: "You don't have permission to do this.",
  404: "We couldn't find what you were looking for.",
  405: "This action isn't allowed right now.",
  409: "This already exists. Try something different.",
  429: "Too many requests. Please wait a moment and try again.",
  500: "Something went wrong on our side. Please try again later.",
  503: "The service is temporarily unavailable. Please try again soon.",
};

export function FormatError(error: unknown, status?: number): string {
  if (error && typeof error === "object" && "Resend" in error) {
    if (status === 400 && error.Resend === "Please register again") {
      return "Your registration is no longer available. Please register again.";
    }
    if (status === 403 && error.Resend === "Wait 30 seconds to resend") {
      return "Please wait 30 seconds before requesting another code.";
    }
  }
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
