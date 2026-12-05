import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { KeyboardAvoidingScreen } from '../components/KeyboardAvoidingScreen';
import { AuthSwitchLink, SignInHeader, SignUpForm } from '../features/auth';

export default function SignUpRoute() {
  const { t } = useTranslation();

  return (
    <KeyboardAvoidingScreen>
      <SignInHeader />
      <SignUpForm onReadTerms={() => router.push('/terms')} />
      <AuthSwitchLink href="/sign-in" label={t('auth.haveAccount')} />
    </KeyboardAvoidingScreen>
  );
}
