import { Component, type ReactNode, type ErrorInfo } from "react";
import { Text, View } from "react-native";
import { showError } from "../errors/errorService";
import ActionButton from "../components/ActionButton";
import layout from "../css/Layout";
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
          <View style={styles.card}>
            <Text accessibilityRole="header" style={layout.sectionTitle}>
              This screen couldn't load.
            </Text>
            <Text style={layout.description}>
              Something went wrong on our side. You can try again.
            </Text>
            <ActionButton
              title="Try again"
              onPress={() => this.setState({ failed: false })}
            />
          </View>
        </View>
      );
    return this.props.children;
  }
}
