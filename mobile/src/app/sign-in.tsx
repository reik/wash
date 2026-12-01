import { KeyboardAvoidingScreen } from '../components/KeyboardAvoidingScreen';
import { SignInForm, SignInHeader } from '../features/auth';

export default function SignInRoute() {
  return (
    <KeyboardAvoidingScreen>
      <SignInHeader />
      <SignInForm />
    </KeyboardAvoidingScreen>
  );
}
