import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../../../api/config';
import { createI18n } from '../../../../i18n';
import { server } from '../../../../test/server';
import { GardenList } from './GardenList';

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), router: { push: jest.fn() } }));

const ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/garden_for_owner`;
const PLANTS = `${SUPABASE_URL}/rest/v1/plants`;
const RESPOND = `${SUPABASE_URL}/functions/v1/respond-line`;
const PLANT_ID = '11111111-1111-4111-8111-111111111111';
const LINE_ID = '33333333-3333-4333-8333-333333333333';
const LINE = "Oh, water. I wasn't worried. …Okay, maybe a little.";

const MOCHI = {
  plant_id: PLANT_ID,
  name: 'Mochi',
  stage: 'growing',
  city: 'Tokyo',
  country_code: 'JP',
  photo_count: 2,
  last_photo_at: null,
  avatar_path: null,
  latest_event_type: 'watered',
  latest_event_at: '2026-11-21T08:00:00Z',
};

async function renderGarden(locale: 'en' | 'ja' = 'en') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n(locale)}>
        <GardenList />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

/** A garden with Mochi, whose one waiting draft leaves the server once it is answered. */
function serveGarden({ answerStatus = 200 }: { answerStatus?: number } = {}) {
  let draft = true;
  let said: string | null = null;
  server.use(
    http.post(ENDPOINT, () => HttpResponse.json([MOCHI])),
    http.get(PLANTS, () =>
      HttpResponse.json([
        {
          id: PLANT_ID,
          drafts: draft ? [{ id: LINE_ID, body: LINE, event: { type: 'watered' } }] : [],
          sent: said === null ? [] : [{ body: said }],
        },
      ]),
    ),
    http.post(RESPOND, async ({ request }) => {
      const { action } = (await request.json()) as { action: string };
      // A closed draft is gone from the server; an unavailable one still waits.
      draft = answerStatus === 503;
      if (answerStatus !== 200) {
        return HttpResponse.json({ error: 'no' }, { status: answerStatus });
      }
      said = action === 'send' ? LINE : null;
      return HttpResponse.json({ id: LINE_ID });
    }),
  );
}

describe('GardenList', () => {
  // Intent: the garden home note, each plant with its latest moment.
  it('should_show_each_plant_with_its_latest_moment', async () => {
    serveGarden();
    await renderGarden();

    expect(await screen.findByText('Mochi')).toBeTruthy();
    expect(screen.getByText('Last: Watered')).toBeTruthy();
  });

  // Intent: the garden home note, the whole garden on opening, even an empty one.
  it('should_show_empty_message_when_owner_has_no_plants', async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.json([])));
    await renderGarden();

    expect(await screen.findByText('No plants yet. Register one to start.')).toBeTruthy();
  });

  // Intent: the approved plan's draft card, mocks 1 and 3.
  it('should_offer_a_waiting_draft_with_the_event_behind_it', async () => {
    serveGarden();
    await renderGarden();

    expect(await screen.findByText('Mochi wants to say')).toBeTruthy();
    expect(screen.getByText(`“${LINE}”`)).toBeTruthy();
    expect(screen.getByText('Because you logged: Watered')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep quiet' })).toBeTruthy();
  });

  // Intent: the approved plan's mock 1, whose Edit button opens mock 2.
  it('should_open_the_edit_screen_with_the_draft_in_hand', async () => {
    serveGarden();
    await renderGarden();

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit' }));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/drafts/edit',
      params: { lineId: LINE_ID, name: 'Mochi', line: LINE },
    });
  });

  it('should_move_a_sent_line_to_its_plant_card_and_note_it_briefly', async () => {
    jest.useFakeTimers();
    serveGarden();
    await renderGarden();

    await fireEvent.press(await screen.findByRole('button', { name: 'Send' }));

    expect(await screen.findByText(`Said: “${LINE}”`)).toBeTruthy();
    expect(screen.getByText('Sent')).toBeTruthy();
    expect(screen.queryByText('Mochi wants to say')).toBeNull();

    await act(() => jest.advanceTimersByTime(4000));
    expect(screen.queryByText('Sent')).toBeNull();
    jest.useRealTimers();
  });

  it('should_remove_the_card_and_say_nothing_when_kept_quiet', async () => {
    serveGarden();
    await renderGarden();

    await fireEvent.press(await screen.findByRole('button', { name: 'Keep quiet' }));

    await waitFor(() => expect(screen.queryByText('Mochi wants to say')).toBeNull());
    expect(screen.queryByText('Sent')).toBeNull();
    expect(screen.queryByText(/^Said:/)).toBeNull();
  });

  it('should_keep_the_card_and_report_an_answer_that_failed', async () => {
    serveGarden({ answerStatus: 503 });
    await renderGarden();

    await fireEvent.press(await screen.findByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.getByText('Mochi wants to say')).toBeTruthy();
  });

  it('should_drop_a_draft_that_no_longer_waits_and_say_why', async () => {
    serveGarden({ answerStatus: 409 });
    await renderGarden();

    await fireEvent.press(await screen.findByRole('button', { name: 'Send' }));

    expect(await screen.findByText('That draft is no longer waiting.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Mochi wants to say')).toBeNull());
    expect(screen.queryByText('Sent')).toBeNull();
  });

  it('should_offer_the_draft_in_japanese', async () => {
    serveGarden();
    await renderGarden('ja');

    expect(await screen.findByText('Mochiが話したいこと')).toBeTruthy();
    expect(screen.getByText(`「${LINE}」`)).toBeTruthy();
    expect(screen.getByText('きっかけの記録：水やり')).toBeTruthy();
    expect(screen.getByRole('button', { name: '送る' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '黙っておく' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '編集' })).toBeTruthy();
  });

  it('should_still_show_the_plants_when_their_lines_cannot_be_read', async () => {
    serveGarden();
    server.use(http.get(PLANTS, () => HttpResponse.json({ message: 'boom' }, { status: 500 })));
    await renderGarden();

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.getByText('Mochi')).toBeTruthy();
  });
});
