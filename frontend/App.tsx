import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import Login from "./pkg/pages/Login";
import Register from "./pkg/pages/Register";
import { navigationRef } from "./pkg/global/navigation";
import Verify from "./pkg/pages/Verify";
import { ErrorProvider } from "./pkg/context/ErrorContext";
import { ErrorBoundary } from "./pkg/context/ErrorBoundary";
import Profile from "./pkg/pages/Profile";
import Home from "./pkg/pages/Home";
import CreateProfile from "./pkg/pages/CreateProfile";
import Plan from "./pkg/pages/Plan";
import Progress from "./pkg/pages/Progress";
import AICoach from "./pkg/pages/AICoach";
import Exercises from "./pkg/pages/Exercises";
import { colors } from "./pkg/css/theme";

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Verify: { email: string };
  Profile: undefined;
  Home: undefined;
  CreateProfile: undefined;
  Plan: undefined;
  Progress: undefined;
  AICoach: undefined;
  Exercises: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <ErrorProvider>
      <ErrorBoundary>
        <NavigationContainer
          ref={navigationRef}
          theme={{
            ...DefaultTheme,
            colors: {
              ...DefaultTheme.colors,
              primary: colors.primary,
              background: colors.background,
              card: colors.surface,
              text: colors.text,
              border: colors.border,
            },
          }}
        >
          <Stack.Navigator
            initialRouteName="Login"
            screenOptions={{
              headerShadowVisible: false,
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Group screenOptions={{ headerShown: false }}>
              <Stack.Screen name="Login" component={Login} />
              <Stack.Screen name="Register" component={Register} />
              <Stack.Screen name="Verify" component={Verify} />
            </Stack.Group>
            <Stack.Group
              screenOptions={{ headerShown: false, animation: "none" }}
            >
              <Stack.Screen name="Home" component={Home} />
              <Stack.Screen name="Plan" component={Plan} />
              <Stack.Screen name="Progress" component={Progress} />
              <Stack.Screen name="AICoach" component={AICoach} />
              <Stack.Screen name="Exercises" component={Exercises} />
              <Stack.Screen name="Profile" component={Profile} />
            </Stack.Group>
            <Stack.Screen
              name="CreateProfile"
              component={CreateProfile}
              options={{ title: "Create your profile" }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </ErrorBoundary>
    </ErrorProvider>
  );
}
