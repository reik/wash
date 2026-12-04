import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { signUpWithPassword } from '../../../api/auth';
import { queryKeys } from '../../../api/queryKeys';
import { signUpSchema, type SignUpInput } from '../schemas';

export function useSignUpForm() {
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', acceptedTerms: false },
  });
  const queryClient = useQueryClient();
  const signUp = useMutation({
    mutationFn: signUpWithPassword,
    // A signed-in session makes the auth gate move on to the garden.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessionUserId }),
  });
  const submit = form.handleSubmit((values) => signUp.mutate(values));

  return { form, submit, signUp };
}
