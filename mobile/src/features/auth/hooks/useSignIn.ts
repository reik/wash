import { useMutation, useQueryClient } from '@tanstack/react-query';

import { signInWithPassword } from '../../../api/auth';
import { queryKeys } from '../../../api/queryKeys';

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: signInWithPassword,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessionUserId }),
  });
}
