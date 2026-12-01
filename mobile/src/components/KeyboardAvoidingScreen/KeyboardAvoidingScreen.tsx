import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';

interface KeyboardAvoidingScreenProps {
  children: ReactNode;
}

// "padding" on both platforms: Android is edge-to-edge on current Expo SDKs,
// so the window no longer resizes for the keyboard and "height" does nothing.
export function KeyboardAvoidingScreen({ children }: KeyboardAvoidingScreenProps) {
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.container}>
      <ScrollView
        testID="keyboard-avoiding-screen-scroll"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fffdf8' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
});
