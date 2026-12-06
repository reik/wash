import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';

import { useAuthRedirect } from '../../hooks/useAuthRedirect';

interface AuthGateProps {
  children: ReactNode;
}

/**
 * Renders the app's screens once the sign-in state is known, and sends the visitor
 * where that state allows. The screens stay mounted during a redirect: swapping them
 * for the redirect would drop the navigator and lose the jump.
 */
export function AuthGate({ children }: AuthGateProps) {
  const { ready, target } = useAuthRedirect();

  if (!ready) {
    return null;
  }
  return (
    <>
      {children}
      {target !== null ? <Redirect href={target} /> : null}
    </>
  );
}
