import { showError } from "../errors/errorService";

// Go's len(string) measures UTF-8 bytes, rather than JavaScript UTF-16 units.
const byteLength = (value: string) => {
  let length = 0;
  for (const ch of value) {
    const code = ch.codePointAt(0)!;
    length += code <= 0x7f ? 1 : code <= 0x7ff ? 2 : code <= 0xffff ? 3 : 4;
  }
  return length;
};

// Match strings.TrimSpace and strings.ToLower in the register handler.
export const NormalizeAuthField = (value: string) =>
  Array.from(value.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, ""))
    .map((ch) => (ch === "\u0130" ? "i" : ch.toLowerCase()))
    .join("");

export const IsValidUsername = (username: string) =>
  byteLength(username) >= 3 &&
  byteLength(username) <= 20 &&
  /^\p{L}+$/u.test(username);

export const IsValidEmail = (email: string) =>
  byteLength(email) <= 150 &&
  /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email);

export const IsValidPassword = (password: string) =>
  byteLength(password) >= 8 &&
  byteLength(password) <= 72 &&
  /\p{Lu}/u.test(password) &&
  /\p{Ll}/u.test(password) &&
  /\p{Nd}/u.test(password) &&
  /[\p{P}\p{S}]/u.test(password);

export const IsValidAuth = (
  username: string,
  email: string,
  password: string,
) => {
  const checks = [
    {
      value: NormalizeAuthField(username),
      validator: IsValidUsername,
      field: "Username",
      message: "Use letters only, with a length of 3–20 UTF-8 bytes.",
    },
    {
      value: NormalizeAuthField(email),
      validator: IsValidEmail,
      field: "Email",
      message: "Enter a valid email address of at most 150 bytes.",
    },
    {
      value: password,
      validator: IsValidPassword,
      field: "Password",
      message:
        "Use 8–72 UTF-8 bytes, including an uppercase letter, a lowercase letter, a digit, and punctuation or a symbol.",
    },
  ];
  for (const check of checks) {
    if (!check.validator(check.value)) {
      showError(`${check.field}: ${check.message}`);
      return false;
    }
  }
  return true;
};
