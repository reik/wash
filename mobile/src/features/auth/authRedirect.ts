export const SIGN_IN_ROUTE = '/sign-in';
export const SIGNED_IN_LANDING_ROUTE = '/garden';

export interface AuthRedirectInput {
  signedIn: boolean;
  firstSegment: string | undefined;
}

/**
 * Where the app should send the visitor, or null to stay put. Signed-out visitors
 * can only be on sign-in; signed-in visitors are moved off sign-in to the garden.
 */
export function authRedirectTarget({ signedIn, firstSegment }: AuthRedirectInput): string | null {
  const onSignIn = firstSegment === 'sign-in';

  if (!signedIn && !onSignIn) {
    return SIGN_IN_ROUTE;
  }
  if (signedIn && onSignIn) {
    return SIGNED_IN_LANDING_ROUTE;
  }
  return null;
}
