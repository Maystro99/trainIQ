import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import styles from "../css/Home";
import layout from "../css/Layout";

export default function Sheet({
  title,
  children,
  onClose,
  busy = false,
  contentKey,
  headerContent,
  footer,
  compact = false,
  fixedHeight = false,
  onBack,
  backLabel = "Back",
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  contentKey?: string | number;
  headerContent?: ReactNode;
  footer?: ReactNode;
  compact?: boolean;
  fixedHeight?: boolean;
  onBack?: () => void;
  backLabel?: string;
}) {
  const { width } = useWindowDimensions();
  const bottom = compact && width < 600;
  const insets = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [contentKey]);
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={[
          styles.overlay,
          bottom && styles.overlayBottom,
          {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: bottom
              ? Math.max(insets.bottom, 12)
              : Math.max(insets.bottom, 20),
          },
        ]}
      >
        <View
          style={[
            styles.sheet,
            bottom && styles.sheetBottom,
            fixedHeight && styles.sheetFixed,
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.sheetHeader}>
            <View style={layout.row}>
              {onBack ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={backLabel}
                  disabled={busy}
                  accessibilityState={{ disabled: busy }}
                  onPress={onBack}
                  style={styles.close}
                >
                  <Text style={styles.closeText}>‹</Text>
                </Pressable>
              ) : null}
              <Text
                accessibilityRole="header"
                style={[layout.sectionTitle, { flex: 1 }]}
              >
                {title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                disabled={busy}
                accessibilityState={{ disabled: busy }}
                onPress={onClose}
                style={styles.close}
              >
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            {headerContent}
          </View>
          <ScrollView
            ref={scroll}
            style={fixedHeight ? styles.sheetScrollFixed : styles.sheetScroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.sheetContent}
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
