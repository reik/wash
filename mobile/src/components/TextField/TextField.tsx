import { useState } from 'react';
import type { Ref } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type KeyboardTypeOptions,
  type ReturnKeyTypeOptions,
  type TextInputInstance,
  TextInput,
} from 'react-native';

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  error?: string;
  secureTextEntry?: boolean;
  /** Adds a show/hide eye button. Use on password fields. */
  passwordToggle?: boolean;
  keyboardType?: KeyboardTypeOptions;
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  inputRef?: Ref<TextInputInstance>;
}

export function TextField({
  label,
  value,
  onChangeText,
  onBlur,
  error,
  secureTextEntry = false,
  passwordToggle = false,
  keyboardType = 'default',
  returnKeyType = 'done',
  onSubmitEditing,
  inputRef,
}: TextFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const hidden = passwordToggle ? !revealed : secureTextEntry;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          onSubmitEditing={onSubmitEditing}
          secureTextEntry={hidden}
          keyboardType={keyboardType}
          returnKeyType={returnKeyType}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, passwordToggle ? styles.inputWithToggle : null, error ? styles.inputError : null]}
        />
        {passwordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            onPress={() => setRevealed((current) => !current)}
            hitSlop={8}
            style={styles.toggle}
          >
            <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={22} color="#5d6b61" />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', marginBottom: 16 },
  label: { fontSize: 14, marginBottom: 6, color: '#1f3d2b', fontWeight: '600' },
  inputRow: { position: 'relative', justifyContent: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#c9d6cc',
    borderRadius: 10,
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f3d2b',
  },
  inputWithToggle: { paddingRight: 48 },
  toggle: { position: 'absolute', right: 14, justifyContent: 'center' },
  inputError: { borderColor: '#b00020' },
  error: { marginTop: 6, fontSize: 13, color: '#b00020' },
});
