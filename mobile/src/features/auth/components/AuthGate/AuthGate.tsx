import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';

import { useAuthRedirect } from '../../hooks/useAuthRedirect';

interface AuthGateProps {
  children: ReactNode;
}

/** Renders the app's screens only when the visitor is where their sign-in state allows. */
export function AuthGate({ children }: AuthGateProps) {
  const { ready, target } = useAuthRedirect();

  if (!ready) {
    return null;
  }
  if (target !== null) {
    return <Redirect href={target} />;
  }
  return <>{children}</>;
}
