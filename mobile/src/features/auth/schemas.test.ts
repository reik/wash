import { signInSchema, signUpSchema } from './schemas';

describe('signInSchema', () => {
  it('should_accept_credentials_when_email_and_password_are_valid', () => {
    const result = signInSchema.safeParse({ email: 'plant@example.com', password: 'long-enough-pass' });
    expect(result.success).toBe(true);
  });

  it('should_reject_email_when_format_is_invalid', () => {
    const result = signInSchema.safeParse({ email: 'not-an-email', password: 'long-enough-pass' });
    expect(result.error?.issues.find((issue) => issue.path[0] === 'email')?.message).toBe(
      'validation.emailInvalid',
    );
  });

  it('should_reject_password_when_shorter_than_8_characters', () => {
    const result = signInSchema.safeParse({ email: 'plant@example.com', password: 'short' });
    expect(result.error?.issues.find((issue) => issue.path[0] === 'password')?.message).toBe(
      'validation.passwordTooShort',
    );
  });
});

const VALID_SIGN_UP = { email: 'plant@example.com', password: 'long-enough-pass', acceptedTerms: true };

function signUpError(input: Partial<typeof VALID_SIGN_UP>, field: string) {
  const result = signUpSchema.safeParse({ ...VALID_SIGN_UP, ...input });
  return result.error?.issues.find((issue) => issue.path[0] === field)?.message;
}

describe('signUpSchema', () => {
  it('should_accept_an_account_when_every_field_is_valid', () => {
    expect(signUpSchema.safeParse(VALID_SIGN_UP).success).toBe(true);
  });

  it('should_reject_a_password_shorter_than_8_characters', () => {
    expect(signUpError({ password: 'short' }, 'password')).toBe('validation.passwordTooShort');
  });

  it('should_reject_a_password_longer_than_72_characters', () => {
    expect(signUpError({ password: 'a'.repeat(73) }, 'password')).toBe('validation.passwordTooLong');
  });

  it('should_reject_an_account_when_terms_are_not_accepted', () => {
    expect(signUpError({ acceptedTerms: false }, 'acceptedTerms')).toBe('validation.termsRequired');
  });
});
