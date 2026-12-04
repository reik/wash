import { z } from 'zod';

export const signInSchema = z.object({
  email: z.email({ error: 'validation.emailInvalid' }),
  password: z.string().min(8, { error: 'validation.passwordTooShort' }),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = signInSchema.extend({
  // 72 is the longest password the auth server accepts.
  password: signInSchema.shape.password.max(72, { error: 'validation.passwordTooLong' }),
  acceptedTerms: z.boolean().refine((accepted) => accepted, { error: 'validation.termsRequired' }),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
