import { useTranslation } from 'react-i18next';

import { KeyboardAvoidingScreen } from '../components/KeyboardAvoidingScreen';
import { AuthSwitchLink, SignInForm, SignInHeader } from '../features/auth';

export default function SignInRoute() {
  const { t } = useTranslation();

  return (
    <KeyboardAvoidingScreen>
      <SignInHeader />
      <SignInForm />
      <AuthSwitchLink href="/sign-up" label={t('auth.createAccount')} />
    </KeyboardAvoidingScreen>
  );
}
