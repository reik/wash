import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from './TextField';

describe('TextField password visibility', () => {
  it('should_hide_password_by_default_when_visibility_toggle_is_enabled', async () => {
    await render(
      <TextField label="Password" value="secret-pass" onChangeText={() => {}} onBlur={() => {}} passwordToggle />,
    );

    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  });

  it('should_show_password_and_offer_hide_when_show_button_is_pressed', async () => {
    await render(
      <TextField label="Password" value="secret-pass" onChangeText={() => {}} onBlur={() => {}} passwordToggle />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));

    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy();
  });
});
