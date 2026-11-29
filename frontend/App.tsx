import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import Login from "./pkg/pages/Login";
import Register from "./pkg/pages/Register";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { setBrandHidden } from "./pkg/global/brand";
import SplashScreen from "./pkg/components/SplashScreen";
import { navigationRef, setSignedIn } from "./pkg/global/navigation";
import { API, APIError } from "./pkg/api/general";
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
  const [initial, setInitial] = useState<keyof RootStackParamList | null>(null);
  const [splashDone, setSplashDone] = useState(false);
  const onSplashDone = useCallback(() => {
    setBrandHidden(false);
    setSplashDone(true);
  }, []);
  useEffect(() => {
    API("/profile", "QUERY", {}, { reportErrors: false })
      .then(() => "Home" as const)
      .catch((error) =>
        error instanceof APIError && error.status === 404
          ? ("CreateProfile" as const)
          : ("Login" as const),
      )
      .then((route) => {
        setSignedIn(route !== "Login");
        setInitial(route);
      });
  }, []);
  return (
    <View style={{ flex: 1 }}>
      {initial ? (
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
                initialRouteName={initial}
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
      ) : null}
      {splashDone ? null : (
        <SplashScreen ready={!!initial} onDone={onSplashDone} />
      )}
    </View>
  );
}
