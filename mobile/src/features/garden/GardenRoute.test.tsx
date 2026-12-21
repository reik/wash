import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';
import type { TestInstance } from 'test-renderer';

import { SUPABASE_URL } from '../../api/config';
import GardenRoute from '../../app/garden';
import CareLogRoute from '../../app/plants/log';
import { createI18n, type Locale } from '../../i18n';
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

/** Whether the text sits inside a native view that keeps clear of the status bar. */
function clearsStatusBar(text: string): boolean {
  let view: TestInstance | null = screen.getByText(text);
  while (view !== null && view.type !== 'RNCSafeAreaView') {
    view = view.parent;
  }
  return view?.props.edges.top === 'additive';
}

async function openGarden(locale: Locale = 'en') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  await renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={createI18n(locale)}>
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
  // Intent: a bug fix; the garden's first line sat under the phone's status bar in every state.
  it.each([
    ['a_garden', () => HttpResponse.json([gardenRow(MOCHI_ID, 'Mochi', 'Tokyo', 'JP')]), 'Today in my garden'],
    ['an_empty_garden', () => HttpResponse.json([]), 'No plants yet. Register one to start.'],
    ['a_failed_read', () => HttpResponse.json({}, { status: 500 }), 'Something went wrong. Please try again.'],
  ])('should_keep_%s_clear_of_the_status_bar', async (_state, answer, text) => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/garden_for_owner`, answer),
      http.get(`${SUPABASE_URL}/rest/v1/plants`, () => HttpResponse.json([])),
    );
    await openGarden();

    await screen.findByText(text);
    expect(clearsStatusBar(text)).toBe(true);
  });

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

  // Intent: the care log names the plant and has a Back link to the garden, in English and Japanese.
  it.each([
    ['en', 'Log event for Pothos', 'Back', 'Today in my garden'],
    ['ja', 'Pothosの出来事を記録する', '戻る', '今日のお庭'],
  ] as const)('should_name_the_plant_on_its_care_log_and_go_back_to_the_garden_in_%s', async (locale, title, back, garden) => {
    server.use(
      http.post(`${SUPABASE_URL}/rest/v1/rpc/garden_for_owner`, () =>
        HttpResponse.json([
          gardenRow(MOCHI_ID, 'Mochi', 'Tokyo', 'JP'),
          gardenRow(POTHOS_ID, 'Pothos', 'Paris', 'FR'),
        ]),
      ),
      http.get(`${SUPABASE_URL}/rest/v1/plants`, () => HttpResponse.json([])),
    );
    await openGarden(locale);

    await fireEvent.press(await screen.findByRole('link', { name: title }));
    expect(await screen.findByRole('header', { name: title })).toBeTruthy();
    expect(clearsStatusBar(back)).toBe(true);

    await fireEvent.press(screen.getByRole('link', { name: back }));
    expect(await screen.findByText(garden)).toBeTruthy();
    // One screen left: Back closed the care log instead of stacking a second garden on it.
    expect(router.canGoBack()).toBe(false);
  });
});
