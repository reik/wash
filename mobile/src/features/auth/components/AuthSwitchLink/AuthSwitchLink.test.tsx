import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { renderRouter } from 'expo-router/testing-library';

import { AuthSwitchLink } from './AuthSwitchLink';

describe('AuthSwitchLink', () => {
  it('should_open_the_target_screen_when_pressed', async () => {
    await renderRouter(
      {
        'sign-in': () => <AuthSwitchLink href="/sign-up" label="Create account" />,
        'sign-up': () => <Text>Sign-up screen</Text>,
      },
      { initialUrl: '/sign-in' },
    );

    await fireEvent.press(screen.getByRole('link', { name: 'Create account' }));

    expect(await screen.findByText('Sign-up screen')).toBeTruthy();
  });
});
