import { useQuery } from '@tanstack/react-query';
import { useSegments } from 'expo-router';

import { queryKeys } from '../../../api/queryKeys';
import { getSessionUserId } from '../../../api/session';
import { authRedirectTarget } from '../authRedirect';

export function useAuthRedirect(): { ready: boolean; target: string | null } {
  const segments = useSegments();
  const session = useQuery({
    queryKey: queryKeys.sessionUserId,
    queryFn: getSessionUserId,
  });

  if (session.data === undefined) {
    return { ready: false, target: null };
  }

  return {
    ready: true,
    target: authRedirectTarget({ signedIn: session.data !== null, firstSegment: segments[0] }),
  };
}
