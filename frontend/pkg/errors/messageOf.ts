import { FormatError } from "./formatError";

// Text for an error that is shown on the form itself instead of as a toast.
export const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : FormatError(error);
