import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../api/config';
import GardenRoute from '../../app/garden';
import CareLogRoute from '../../app/plants/log';
import { createI18n } from '../../i18n';
import { server } from '../../test/server';

const MOCHI_ID = '11111111-1111-4111-8111-111111111111';
const POTHOS_ID = '22222222-2222-4222-8222-222222222222';
const EVENT_ID = '44444444-4444-4444-8444-444444444444';

function gardenRow(plantId: string, name: string, city: string, countryCode: string) {
  return {
    plant_id: plantId,
    name,
    stage: 'growing',
    city,
    country_code: countryCode,
    photo_count: 0,
    last_photo_at: null,
    avatar_path: null,
    latest_event_type: null,
    latest_event_at: null,
  };
}

async function openGarden() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  await renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={createI18n('en')}>
            <Stack screenOptions={{ headerShown: false }} />
          </I18nextProvider>
        </QueryClientProvider>
      ),
      garden: GardenRoute,
      'plants/log': CareLogRoute,
    },
    { initialUrl: '/garden' },
  );
}

describe('GardenRoute', () => {
  // Intent: an owner can open a plant's care log from the garden without typing a route.
  it('should_open_the_care_log_of_the_plant_whose_link_is_pressed', async () => {
    let logged: unknown = null;
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/garden_for_owner`, () =>
        HttpResponse.json([
          gardenRow(MOCHI_ID, 'Mochi', 'Tokyo', 'JP'),
          gardenRow(POTHOS_ID, 'Pothos', 'Paris', 'FR'),
        ]),
      ),
      http.get(`${SUPABASE_URL}/rest/v1/plants`, () => HttpResponse.json([])),
      http.post(`${SUPABASE_URL}/rest/v1/plant_events`, async ({ request }) => {
        logged = await request.json();
        return HttpResponse.json({ id: EVENT_ID }, { status: 201 });
      }),
      http.post(`${SUPABASE_URL}/functions/v1/draft-line`, () =>
        HttpResponse.json({ draft: null, reason: 'slot_taken' }),
      ),
    );
    await openGarden();

    await fireEvent.press(await screen.findByRole('link', { name: 'Log event for Pothos' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Log event' }));

    await waitFor(() => expect(logged).toEqual({ plant_id: POTHOS_ID, type: 'watered', source: 'owner_log' }));
  });
});
