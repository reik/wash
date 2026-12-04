import { useRef } from 'react';
import { Controller } from 'react-hook-form';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { useTranslation } from 'react-i18next';

import { TextField } from '../../../../components/TextField';
import { useSignUpForm } from '../../hooks/useSignUpForm';
import { TermsCheckbox } from '../TermsCheckbox/TermsCheckbox';

interface SignUpFormProps {
  onReadTerms: () => void;
}

export function SignUpForm({ onReadTerms }: SignUpFormProps) {
  const { t } = useTranslation();
  const { form, submit, signUp } = useSignUpForm();
  const { control, formState } = form;
  const passwordRef = useRef<TextInputInstance>(null);
  const message = (key: string | undefined) => (key ? t(key) : undefined);

  if (signUp.data?.needsEmailConfirmation) {
    return <Text style={styles.notice}>{t('auth.confirmEmail')}</Text>;
  }

  return (
    <View style={styles.container}>
      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <TextField
            label={t('auth.email')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            error={message(formState.errors.email?.message)}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <TextField
            label={t('auth.password')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            passwordToggle
            inputRef={passwordRef}
            error={message(formState.errors.password?.message)}
          />
        )}
      />
      <Controller
        control={control}
        name="acceptedTerms"
        render={({ field }) => (
          <TermsCheckbox
            checked={field.value}
            onChange={field.onChange}
            onReadTerms={onReadTerms}
            error={message(formState.errors.acceptedTerms?.message)}
          />
        )}
      />
      {signUp.error ? <Text style={styles.formError}>{t(signUp.error.message)}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('auth.createAccount')}
        accessibilityState={{ disabled: signUp.isPending, busy: signUp.isPending }}
        disabled={signUp.isPending}
        onPress={() => void submit()}
        style={[styles.button, signUp.isPending ? styles.buttonPending : null]}
      >
        {signUp.isPending ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.buttonLabel}>{t('auth.createAccount')}</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  notice: { fontSize: 16, color: '#1f3d2b', textAlign: 'center' },
  formError: { marginBottom: 12, fontSize: 14, color: '#b00020' },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    backgroundColor: '#3b8660',
    borderRadius: 12,
    paddingVertical: 12,
  },
  buttonPending: { opacity: 0.7 },
  buttonLabel: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
});
