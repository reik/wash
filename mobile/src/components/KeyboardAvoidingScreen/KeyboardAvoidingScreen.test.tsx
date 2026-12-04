import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { KeyboardAvoidingScreen } from './KeyboardAvoidingScreen';

describe('KeyboardAvoidingScreen', () => {
  it('should_render_children', async () => {
    await render(
      <KeyboardAvoidingScreen>
        <Text>Password</Text>
      </KeyboardAvoidingScreen>,
    );

    expect(screen.getByText('Password')).toBeTruthy();
  });

  it('should_make_content_scrollable_so_focused_field_can_move_above_keyboard', async () => {
    await render(
      <KeyboardAvoidingScreen>
        <Text>Password</Text>
      </KeyboardAvoidingScreen>,
    );

    expect(screen.getByTestId('keyboard-avoiding-screen-scroll')).toBeTruthy();
  });

  it('should_keep_taps_working_while_keyboard_is_open', async () => {
    await render(
      <KeyboardAvoidingScreen>
        <Text>Password</Text>
      </KeyboardAvoidingScreen>,
    );

    expect(
      screen.getByTestId('keyboard-avoiding-screen-scroll').props.keyboardShouldPersistTaps,
    ).toBe('handled');
  });
});
