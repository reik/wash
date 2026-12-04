export const SIGN_IN_ROUTE = '/sign-in';
export const SIGNED_IN_LANDING_ROUTE = '/garden';

export interface AuthRedirectInput {
  signedIn: boolean;
  firstSegment: string | undefined;
}

/** Screens for getting into an account. */
const ENTRY_SEGMENTS: readonly string[] = ['sign-in', 'sign-up'];
/** Screens anyone may read, signed in or not. */
const OPEN_SEGMENTS: readonly string[] = ['terms'];

/**
 * Where the app should send the visitor, or null to stay put. Signed-out visitors
 * can only be on the entry and open screens; signed-in visitors are moved off the
 * entry screens to the garden.
 */
export function authRedirectTarget({ signedIn, firstSegment }: AuthRedirectInput): string | null {
  const segment = firstSegment ?? '';
  const onEntry = ENTRY_SEGMENTS.includes(segment);

  if (!signedIn && !onEntry && !OPEN_SEGMENTS.includes(segment)) {
    return SIGN_IN_ROUTE;
  }
  if (signedIn && onEntry) {
    return SIGNED_IN_LANDING_ROUTE;
  }
  return null;
}
