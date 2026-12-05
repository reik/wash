import { authRedirectTarget } from './authRedirect';

describe('authRedirectTarget', () => {
  it('should_send_signed_out_user_to_sign_in_when_on_home', () => {
    expect(authRedirectTarget({ signedIn: false, firstSegment: undefined })).toBe('/sign-in');
  });

  it('should_send_signed_out_user_to_sign_in_when_on_a_plant_screen', () => {
    expect(authRedirectTarget({ signedIn: false, firstSegment: 'garden' })).toBe('/sign-in');
  });

  it('should_keep_signed_out_user_on_sign_in', () => {
    expect(authRedirectTarget({ signedIn: false, firstSegment: 'sign-in' })).toBeNull();
  });

  it('should_send_signed_in_user_to_garden_when_on_sign_in', () => {
    expect(authRedirectTarget({ signedIn: true, firstSegment: 'sign-in' })).toBe('/garden');
  });

  it('should_keep_signed_in_user_where_they_are', () => {
    expect(authRedirectTarget({ signedIn: true, firstSegment: 'garden' })).toBeNull();
  });

  it('should_keep_signed_out_user_on_sign_up', () => {
    expect(authRedirectTarget({ signedIn: false, firstSegment: 'sign-up' })).toBeNull();
  });

  it('should_keep_signed_out_user_on_terms', () => {
    expect(authRedirectTarget({ signedIn: false, firstSegment: 'terms' })).toBeNull();
  });

  it('should_send_signed_in_user_to_garden_when_on_sign_up', () => {
    expect(authRedirectTarget({ signedIn: true, firstSegment: 'sign-up' })).toBe('/garden');
  });

  it('should_let_signed_in_user_read_the_terms', () => {
    expect(authRedirectTarget({ signedIn: true, firstSegment: 'terms' })).toBeNull();
  });
});
