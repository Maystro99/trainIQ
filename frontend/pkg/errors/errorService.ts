import { FormatError } from "./formatError";

type ErrorHandler = (message: string) => void;
let handler: ErrorHandler | undefined;
const reported = new WeakSet<Error>();
let pending: string | undefined;

export function setErrorHandler(next: ErrorHandler) {
  handler = next;
  if (pending) {
    next(pending);
    pending = undefined;
  }
  return () => {
    if (handler === next) handler = undefined;
  };
}

// Use from API helpers, validators, or a component's catch block.
export function showError(error: unknown) {
  if (error instanceof Error) {
    if (reported.has(error)) return;
    reported.add(error);
  }
  const message = FormatError(error);
  if (handler) handler(message);
  else pending = message;
}
