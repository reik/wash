import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../../../api/config';
import { queryKeys } from '../../../../api/queryKeys';
import { createI18n } from '../../../../i18n';
import { server } from '../../../../test/server';
import { CareLogForm } from './CareLogForm';

const PLANT_ID = '11111111-1111-4111-8111-111111111111';
const EVENT_ID = '44444444-4444-4444-8444-444444444444';
const ENDPOINT = `${SUPABASE_URL}/rest/v1/plant_events`;
const DRAFT = `${SUPABASE_URL}/functions/v1/draft-line`;

async function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n('en')}>
        <CareLogForm plantId={PLANT_ID} />
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

describe('CareLogForm', () => {
  it('should_show_confirmation_when_event_is_logged', async () => {
    server.use(
      http.post(ENDPOINT, () => HttpResponse.json({ id: EVENT_ID }, { status: 201 })),
      http.post(DRAFT, () => HttpResponse.json({ draft: null, reason: 'slot_taken' })),
    );
    await renderForm();

    await fireEvent.press(screen.getByRole('radio', { name: 'Repotted' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Log event' }));

    expect(await screen.findByText('Event logged')).toBeTruthy();
  });

  it('should_show_failure_message_when_database_rejects_the_event', async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.json({ message: 'denied' }, { status: 403 })));
    await renderForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Log event' }));

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeTruthy();
  });

  // Intent: plan question 3, a line is drafted right after the owner logs.
  it('should_ask_for_a_draft_about_the_logged_event_and_refresh_the_garden', async () => {
    let asked: unknown = null;
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    server.use(
      http.post(ENDPOINT, () => HttpResponse.json({ id: EVENT_ID }, { status: 201 })),
      http.post(DRAFT, async ({ request }) => {
        asked = await request.json();
        await answered;
        return HttpResponse.json({ draft: { id: PLANT_ID } }, { status: 201 });
      }),
    );
    const queryClient = await renderForm();
    queryClient.setQueryData(queryKeys.garden, []);

    await fireEvent.press(screen.getByRole('button', { name: 'Log event' }));

    // The log is confirmed without waiting for the draft.
    expect(await screen.findByText('Event logged')).toBeTruthy();
    await waitFor(() => expect(asked).toEqual({ eventId: EVENT_ID }));
    // Reading the garden again after the draft arrives is what shows it.
    queryClient.setQueryData(queryKeys.garden, []);
    answer();
    await waitFor(() => expect(queryClient.getQueryState(queryKeys.garden)?.isInvalidated).toBe(true));
  });

  it('should_keep_the_log_confirmed_and_refresh_when_drafting_fails', async () => {
    server.use(
      http.post(ENDPOINT, () => HttpResponse.json({ id: EVENT_ID }, { status: 201 })),
      http.post(DRAFT, () => HttpResponse.json({ error: 'drafter_unavailable' }, { status: 503 })),
    );
    const queryClient = await renderForm();
    queryClient.setQueryData(queryKeys.garden, []);

    await fireEvent.press(screen.getByRole('button', { name: 'Log event' }));

    expect(await screen.findByText('Event logged')).toBeTruthy();
    await waitFor(() => expect(queryClient.getQueryState(queryKeys.garden)?.isInvalidated).toBe(true));
    expect(screen.queryByText('Something went wrong. Please try again.')).toBeNull();
  });
});
