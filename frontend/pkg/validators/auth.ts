import { Alert } from "react-native";

export const IsValidAuth = (
  username: string,
  email: string,
  password: string,
) => {
  const checks = [
    { value: username, validator: IsValidUsername, field: "username" },
    { value: email, validator: IsValidEmail, field: "email" },
    { value: password, validator: IsValidPassword, field: "password" },
  ];

  for (const check of checks) {
    if (!check.validator(check.value)) {
      Alert.alert(check.field, "Invalid Input");
      return false;
    }
  }

  return true;
};

const IsValidUsername = (username: string) =>
  !username.includes(" ") && username.length >= 3 && username.length <= 20;

const IsValidAge = (age: string) => {
  const n = Number(age);
  return Number.isInteger(n) && n >= 13 && n <= 100;
};

const IsValidGender = (gender: string) =>
  gender === "male" || gender === "female";

const IsValidPassword = (password: string) => {
  var minLen, hasUpper, hasLower, hasNum, hasSpecial;
  if (password.length >= 8) minLen = true;

  for (const ch of password) {
    if (/[A-Z]/.test(ch)) {
      hasUpper = true;
    } else if (/[a-z]/.test(ch)) {
      hasLower = true;
    } else if (/[0-9]/.test(ch)) {
      hasNum = true;
    } else if (/[^A-Za-z0-9]/.test(ch)) {
      hasSpecial = true;
    }
  }

  return minLen && hasUpper && hasLower && hasNum && hasSpecial;
};

export const IsValidEmail = (email: string) => {
  const regex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
  return regex.test(email);
};
