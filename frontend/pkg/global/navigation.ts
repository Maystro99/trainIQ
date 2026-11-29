import {
  createNavigationContainerRef,
  StackActions,
} from "@react-navigation/native";
import type { RootStackParamList } from "../../App";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const AUTH_PAGES = ["Login", "Register", "Verify"];
let signedIn = false;
export const setSignedIn = (value: boolean) => {
  signedIn = value;
};
// Signed-in users are never sent to an auth page. Session loss (401/logout)
// navigates to Login, which clears the flag; that is the only way back.
const guard = <T extends { 0: string }>(args: T): T => {
  const page = args[0];
  if (page === "Login") signedIn = false;
  else if (signedIn && AUTH_PAGES.includes(page)) return ["Home"] as unknown as T;
  else if (!AUTH_PAGES.includes(page)) signedIn = true;
  return args;
};

type NavigationArgs = {
  [
    Screen in keyof RootStackParamList
  ]: undefined extends RootStackParamList[Screen]
    ? [screen: Screen, params?: RootStackParamList[Screen]]
    : [screen: Screen, params: RootStackParamList[Screen]];
}[keyof RootStackParamList];

export const navigatePage = (...args: NavigationArgs) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate(...guard(args));
  }
};

export const replacePage = (...args: NavigationArgs) => {
  if (navigationRef.isReady()) {
    const [screen, params] = guard(args);
    navigationRef.dispatch(StackActions.replace(screen, params));
  }
};

export const resetPage = (...args: NavigationArgs) => {
  if (navigationRef.isReady()) {
    const [screen, params] = guard(args);
    navigationRef.resetRoot({
      index: 0,
      routes: [{ name: screen, params }],
    });
  }
};
