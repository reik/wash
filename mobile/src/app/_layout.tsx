import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { getLocales } from 'expo-localization';
import { I18nextProvider } from 'react-i18next';

import { AuthGate } from '../features/auth/components/AuthGate/AuthGate';
import { createI18n, resolveLocale } from '../i18n';

const i18n = createI18n(resolveLocale(getLocales()[0]?.languageTag ?? 'en'));
const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <AuthGate>
          <Stack screenOptions={{ headerShown: false }} />
        </AuthGate>
      </I18nextProvider>
    </QueryClientProvider>
  );
}
