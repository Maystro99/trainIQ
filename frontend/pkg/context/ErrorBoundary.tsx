import { Component, type ReactNode, type ErrorInfo } from "react";
import { Button, Text, View } from "react-native";
import { showError } from "../errors/errorService";
import styles from "../css/ErrorBoundary";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
    showError("This screen couldn't load. Please try again.");
  }
  render() {
    if (this.state.failed)
      return (
        <View style={styles.container}>
          <Text>This screen couldn't load.</Text>
          <Button
            title="Try again"
            onPress={() => this.setState({ failed: false })}
          />
        </View>
      );
    return this.props.children;
  }
}
