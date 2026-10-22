jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);

// Only the native screen host is substituted; the app's navigator, router,
// navigation ref, route components, and all API adapters run unchanged.
jest.mock("react-native-screens", () => {
  const { View } = require("react-native");
  return {
    ScreenStack: View,
    ScreenStackItem: View,
    ScreenStackHeaderConfig: View,
    ScreenStackHeaderSubview: View,
    ScreenStackHeaderLeftView: View,
    ScreenStackHeaderCenterView: View,
    ScreenStackHeaderRightView: View,
    ScreenStackHeaderBackButtonImage: View,
    ScreenStackHeaderSearchBarView: View,
    compatibilityFlags: {},
    enableScreens: jest.fn(),
  };
});

process.env.DEBUG_PRINT_LIMIT = "1800";
