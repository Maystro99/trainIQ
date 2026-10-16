import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Pressable, Text, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import styles, { getOverlayStyle } from "../css/ErrorContext";
import { setErrorHandler, showError } from "../errors/errorService";

const ErrorContext = createContext<{ showError: typeof showError } | undefined>(
  undefined,
);

function ErrorToast({
  message,
  dismiss,
}: {
  message: string;
  dismiss: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={getOverlayStyle(insets.top)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${message}. Dismiss error`}
        onPress={dismiss}
        style={styles.toast}
      >
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          style={styles.text}
        >
          {message}
        </Text>
        <Text style={styles.dismiss}>Tap to dismiss</Text>
      </Pressable>
    </View>
  );
}

export function ErrorProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setMessage("");
  }, []);
  const display = useCallback(
    (next: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);
      timer.current = setTimeout(dismiss, 3000);
    },
    [dismiss],
  );
  useEffect(() => {
    const unregister = setErrorHandler(display);
    return () => {
      unregister();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [display]);
  return (
    <SafeAreaProvider>
      <ErrorContext.Provider value={{ showError }}>
        {children}
        {message ? <ErrorToast message={message} dismiss={dismiss} /> : null}
      </ErrorContext.Provider>
    </SafeAreaProvider>
  );
}

export function useError() {
  const context = useContext(ErrorContext);
  if (!context) throw new Error("useError must be used inside ErrorProvider");
  return context;
}
