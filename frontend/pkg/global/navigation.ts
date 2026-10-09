import {
  createNavigationContainerRef,
  StackActions,
} from "@react-navigation/native";
import type { RootStackParamList } from "../../App";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

type NavigationArgs = {
  [Screen in keyof RootStackParamList]: undefined extends RootStackParamList[Screen]
    ? [screen: Screen, params?: RootStackParamList[Screen]]
    : [screen: Screen, params: RootStackParamList[Screen]];
}[keyof RootStackParamList];

export const navigatePage = (...args: NavigationArgs) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate(...args);
  }
};

export const replacePage = (...args: NavigationArgs) => {
  if (navigationRef.isReady()) {
    navigationRef.dispatch(StackActions.replace(args[0], args[1]));
  }
};
