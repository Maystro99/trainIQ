module.exports = {
  preset: "@react-native/jest-preset",
  testMatch: ["<rootDir>/tests/native/**/*.test.js"],
  setupFilesAfterEnv: ["<rootDir>/tests/native/setup.js"],
  transform: {
    "^.+\\.[jt]sx?$": ["babel-jest", { presets: ["babel-preset-expo"] }],
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-safe-area-context|react-native-screens|expo|@expo)/)",
  ],
  clearMocks: true,
  collectCoverageFrom: [
    "App.tsx",
    "pkg/{api,components,context,errors,global,pages,validators}/**/*.{ts,tsx}",
  ],
  testTimeout: 15000,
};
