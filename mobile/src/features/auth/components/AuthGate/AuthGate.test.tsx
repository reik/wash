import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Pressable, Text } from 'react-native';

import { queryKeys } from '../../../../api/queryKeys';
import { AuthGate } from './AuthGate';

function SignInScreen() {
  const queryClient = useQueryClient();

  return (
    <Pressable onPress={() => queryClient.setQueryData(queryKeys.sessionUserId, 'user-1')}>
      <Text>Sign in now</Text>
    </Pressable>
  );
}

async function renderApp(userId: string | null) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(queryKeys.sessionUserId, userId);

  await renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={queryClient}>
          <AuthGate>
            <Stack screenOptions={{ headerShown: false }} />
          </AuthGate>
        </QueryClientProvider>
      ),
      index: () => <Text>Home screen</Text>,
      garden: () => <Text>Garden screen</Text>,
      'sign-in': SignInScreen,
    },
    { initialUrl: '/' },
  );
}

async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(500);
  });
}

describe('AuthGate', () => {
  it('should_land_on_garden_when_visitor_signs_in', async () => {
    await renderApp(null);
    await screen.findByText('Sign in now');

    await fireEvent.press(screen.getByText('Sign in now'));
    await settle();

    expect(screen.getByText('Garden screen')).toBeTruthy();
  });

  it('should_send_signed_out_visitor_to_sign_in', async () => {
    await renderApp(null);
    await settle();

    expect(screen.getByText('Sign in now')).toBeTruthy();
  });
});
