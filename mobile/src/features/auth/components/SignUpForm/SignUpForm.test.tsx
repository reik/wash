import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { delay, http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../../../api/config';
import { createI18n } from '../../../../i18n';
import { server } from '../../../../test/server';
import { SignUpForm } from './SignUpForm';

async function renderSignUpForm(onReadTerms: () => void = () => {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('en')}>
        <SignUpForm onReadTerms={onReadTerms} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

async function fillAndSubmit({ email = 'new@example.com', acceptTerms = true } = {}) {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), 'long-enough-pass');
  if (acceptTerms) {
    await fireEvent.press(screen.getByRole('checkbox', { name: 'I accept the terms of use' }));
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
}

describe('SignUpForm', () => {
  it('should_show_email_error_when_email_is_not_valid', async () => {
    await renderSignUpForm();

    await fillAndSubmit({ email: 'not-an-email' });

    expect(await screen.findByText('Enter a valid email address')).toBeTruthy();
  });

  it('should_ask_for_the_terms_when_they_are_not_accepted', async () => {
    await renderSignUpForm();

    await fillAndSubmit({ acceptTerms: false });

    expect(await screen.findByText('Accept the terms to continue')).toBeTruthy();
  });

  it('should_mark_the_checkbox_checked_when_pressed', async () => {
    await renderSignUpForm();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'I accept the terms of use' }));

    expect(screen.getByRole('checkbox').props.accessibilityState?.checked).toBe(true);
  });

  it('should_open_the_terms_when_the_terms_link_is_pressed', async () => {
    const onReadTerms = jest.fn();
    await renderSignUpForm(onReadTerms);

    await fireEvent.press(screen.getByRole('link', { name: 'Read the terms' }));

    expect(onReadTerms).toHaveBeenCalledTimes(1);
  });

  it('should_ask_to_check_email_when_the_account_needs_confirmation', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/signup`, () =>
        HttpResponse.json({ id: 'user-456', aud: 'authenticated', email: 'new@example.com' }),
      ),
    );
    await renderSignUpForm();

    await fillAndSubmit();

    expect(await screen.findByText('Check your email to confirm your account.')).toBeTruthy();
  });

  it('should_show_email_taken_when_the_account_already_exists', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/signup`, () =>
        HttpResponse.json({ error_code: 'user_already_exists', msg: 'User already registered' }, { status: 422 }),
      ),
    );
    await renderSignUpForm();

    await fillAndSubmit();

    expect(await screen.findByText('That email already has an account')).toBeTruthy();
  });

  it('should_disable_the_button_while_the_request_is_in_flight', async () => {
    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/signup`, async () => {
        await delay(200);
        return HttpResponse.json({ error_code: 'unexpected_failure' }, { status: 500 });
      }),
    );
    await renderSignUpForm();

    await fillAndSubmit();

    const button = screen.getByRole('button', { name: 'Create account' });
    expect(button.props.accessibilityState?.disabled).toBe(true);
    expect(await screen.findByText('We could not create your account. Please try again.')).toBeTruthy();
  });
});
