import { http, HttpResponse } from 'msw';

import { server } from '../test/server';
import { signInWithPassword, signUpWithPassword, TERMS_VERSION } from './auth';
import { SUPABASE_URL } from './config';

describe('signInWithPassword', () => {
  it('should_return_user_id_when_credentials_are_correct', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/token`, () =>
        HttpResponse.json({
          access_token: 'token',
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: 9999999999,
          refresh_token: 'refresh',
          user: { id: 'user-123', aud: 'authenticated', email: 'plant@example.com' },
        }),
      ),
    );

    const user = await signInWithPassword({ email: 'plant@example.com', password: 'long-enough-pass' });

    expect(user.id).toBe('user-123');
  });

  it('should_throw_invalid_credentials_when_server_rejects_password', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/token`, () =>
        HttpResponse.json(
          { error: 'invalid_grant', error_description: 'Invalid login credentials' },
          { status: 400 },
        ),
      ),
    );

    await expect(
      signInWithPassword({ email: 'plant@example.com', password: 'wrong-password' }),
    ).rejects.toThrow('auth.invalidCredentials');
  });
});

const NEW_ACCOUNT = { email: 'new@example.com', password: 'long-enough-pass', acceptedTerms: true };
const NEW_USER = { id: 'user-456', aud: 'authenticated', email: 'new@example.com' };

function respondToSignUp(body: Record<string, unknown>, status = 200) {
  server.use(http.post(`${SUPABASE_URL}/auth/v1/signup`, () => HttpResponse.json(body, { status })));
}

describe('signUpWithPassword', () => {
  it('should_not_need_confirmation_when_the_server_signs_the_user_in', async () => {
    respondToSignUp({
      access_token: 'token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: 9999999999,
      refresh_token: 'refresh',
      user: NEW_USER,
    });

    await expect(signUpWithPassword(NEW_ACCOUNT)).resolves.toEqual({ needsEmailConfirmation: false });
  });

  it('should_need_confirmation_when_the_server_returns_no_session', async () => {
    respondToSignUp(NEW_USER);

    await expect(signUpWithPassword(NEW_ACCOUNT)).resolves.toEqual({ needsEmailConfirmation: true });
  });

  it('should_record_the_accepted_terms_version_with_the_account', async () => {
    let sent: unknown;
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/signup`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(NEW_USER);
      }),
    );

    await signUpWithPassword(NEW_ACCOUNT);

    expect(sent).toMatchObject({ data: { terms_version: TERMS_VERSION } });
  });

  it('should_not_send_its_own_acceptance_time_because_the_server_records_it', async () => {
    let sent: { data?: Record<string, unknown> } = {};
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/signup`, async ({ request }) => {
        sent = (await request.json()) as { data?: Record<string, unknown> };
        return HttpResponse.json(NEW_USER);
      }),
    );

    await signUpWithPassword(NEW_ACCOUNT);

    expect(sent.data).not.toHaveProperty('terms_accepted_at');
  });

  it('should_throw_email_taken_when_the_account_already_exists', async () => {
    respondToSignUp({ code: 422, error_code: 'user_already_exists', msg: 'User already registered' }, 422);

    await expect(signUpWithPassword(NEW_ACCOUNT)).rejects.toThrow('auth.emailTaken');
  });

  it('should_throw_weak_password_when_the_server_rejects_the_password', async () => {
    respondToSignUp(
      { code: 422, error_code: 'weak_password', msg: 'Password is too weak', weak_password: { reasons: ['pwned'] } },
      422,
    );

    await expect(signUpWithPassword(NEW_ACCOUNT)).rejects.toThrow('auth.weakPassword');
  });

  it('should_throw_a_general_failure_for_any_other_error', async () => {
    respondToSignUp({ code: 500, error_code: 'unexpected_failure', msg: 'boom' }, 500);

    await expect(signUpWithPassword(NEW_ACCOUNT)).rejects.toThrow('auth.signUpFailed');
  });
});
