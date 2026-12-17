import type { AuthError, User } from '@supabase/supabase-js';

import type { SignInInput, SignUpInput } from '../features/auth/schemas';
import { supabase } from './supabase';

export const INVALID_CREDENTIALS_ERROR = 'auth.invalidCredentials';

/** Which terms text was accepted. Change it whenever the terms change. */
export const TERMS_VERSION = 'placeholder-2026-12';

const SIGN_UP_ERRORS: Record<string, string> = {
  user_already_exists: 'auth.emailTaken',
  weak_password: 'auth.weakPassword',
};

export interface SignUpResult {
  needsEmailConfirmation: boolean;
}

function signUpErrorKey(error: AuthError): string {
  return SIGN_UP_ERRORS[error.code ?? ''] ?? 'auth.signUpFailed';
}

export async function signInWithPassword({ email, password }: SignInInput): Promise<User> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    throw new Error(INVALID_CREDENTIALS_ERROR);
  }

  return data.user;
}

export async function signUpWithPassword({ email, password }: SignUpInput): Promise<SignUpResult> {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // Only the version: the database records the acceptance time itself.
    options: { data: { terms_version: TERMS_VERSION } },
  });

  if (error) {
    throw new Error(signUpErrorKey(error));
  }

  return { needsEmailConfirmation: data.session === null };
}
