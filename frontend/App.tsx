import { NavigationContainer } from "@react-navigation/native";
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

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  Verify: { email: string };
  Profile: undefined;
  Home: undefined;
  CreateProfile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <ErrorProvider>
      <ErrorBoundary>
        <NavigationContainer ref={navigationRef}>
          <Stack.Navigator
            initialRouteName="Login"
            // screenOptions={{ headerShown: false }}
          >
            <Stack.Screen name="Login" component={Login} />
            <Stack.Screen name="Register" component={Register} />
            <Stack.Screen name="Verify" component={Verify} />
            <Stack.Screen name="Profile" component={Profile} />
            <Stack.Screen name="Home" component={Home} />
            <Stack.Screen name="CreateProfile" component={CreateProfile} />
          </Stack.Navigator>
        </NavigationContainer>
      </ErrorBoundary>
    </ErrorProvider>
  );
}
