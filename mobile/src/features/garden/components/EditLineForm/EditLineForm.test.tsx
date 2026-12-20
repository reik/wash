// Intent: the approved plan's edit screen, mock 2, and its answers to respond-line.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { http, HttpResponse } from 'msw';
import { I18nextProvider } from 'react-i18next';

import { SUPABASE_URL } from '../../../../api/config';
import { queryKeys } from '../../../../api/queryKeys';
import { createI18n } from '../../../../i18n';
import { server } from '../../../../test/server';
import { EditLineForm } from './EditLineForm';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
}));

const RESPOND = `${SUPABASE_URL}/functions/v1/respond-line`;
const LINE_ID = '33333333-3333-4333-8333-333333333333';
const LINE = "Oh, water. I wasn't worried. Okay, a little.";

async function renderForm(locale: 'en' | 'ja' = 'en') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={createI18n(locale)}>
        <EditLineForm lineId={LINE_ID} plantName="Mochi" line={LINE} />
      </I18nextProvider>
    </QueryClientProvider>,
  );

  return queryClient;
}

/** Answers every edit with `status`, and keeps what was asked. */
function serveAnswer(status = 200, error = 'no') {
  const asked: unknown[] = [];
  server.use(
    http.post(RESPOND, async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json(status === 200 ? { id: LINE_ID, status: 'posted' } : { error }, { status });
    }),
  );
  return asked;
}

const field = () => screen.getByLabelText('Line');
const sendButton = () => screen.getByRole('button', { name: 'Send' });

beforeEach(() => jest.clearAllMocks());

describe('EditLineForm', () => {
  it('should_start_from_the_draft_with_its_count_and_hint', async () => {
    await renderForm();

    expect(screen.getByText("Edit Mochi's line")).toBeTruthy();
    expect(field().props.value).toBe(LINE);
    expect(screen.getByText('44 / 120')).toBeTruthy();
    expect(screen.getByText('No links, names or contact details.')).toBeTruthy();
  });

  it('should_send_the_edited_text_note_it_and_go_back', async () => {
    const asked = serveAnswer();
    const queryClient = await renderForm();

    await fireEvent.changeText(field(), 'Water. Finally.');
    await fireEvent.press(sendButton());

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(asked).toEqual([{ lineId: LINE_ID, action: 'edit', body: 'Water. Finally.' }]);
    expect(queryClient.getQueryData(queryKeys.answerNote)).toBe('sent');
  });

  // respond-line counts code points after trimming, so an emoji is one character.
  it('should_count_as_the_server_does', async () => {
    await renderForm();

    await fireEvent.changeText(field(), `  ${'🌿'.repeat(120)}  `);

    expect(screen.getByText('120 / 120')).toBeTruthy();
    expect(sendButton()).toBeEnabled();
  });

  it.each([
    ['too_long', 'a'.repeat(121)],
    ['blank', '   '],
  ])('should_not_send_a_%s_line', async (_, text) => {
    await renderForm();

    await fireEvent.changeText(field(), text);

    expect(sendButton()).toBeDisabled();
  });

  it('should_say_a_refused_line_cannot_be_shared_until_it_is_changed', async () => {
    serveAnswer(422, 'text_flagged');
    await renderForm();

    await fireEvent.press(sendButton());

    expect(await screen.findByText("This can't be shared here. Want to edit it?")).toBeTruthy();
    expect(field().props.value).toBe(LINE);
    expect(router.back).not.toHaveBeenCalled();

    await fireEvent.changeText(field(), 'Water.');

    await waitFor(() => expect(screen.queryByText("This can't be shared here. Want to edit it?")).toBeNull());
  });

  it('should_ask_to_try_again_when_the_check_is_unavailable', async () => {
    serveAnswer(503, 'moderation_unavailable');
    await renderForm();

    await fireEvent.press(sendButton());

    expect(await screen.findByText("We can't check this right now. Please try again.")).toBeTruthy();
    expect(sendButton()).toBeEnabled();
    expect(router.back).not.toHaveBeenCalled();
  });

  it('should_go_back_and_note_that_an_expired_draft_has_gone', async () => {
    serveAnswer(409, 'draft_closed');
    const queryClient = await renderForm();

    await fireEvent.press(sendButton());

    await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
    expect(queryClient.getQueryData(queryKeys.answerNote)).toBe('closed');
  });

  it('should_go_back_on_cancel_without_answering', async () => {
    const asked = serveAnswer();
    await renderForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(router.back).toHaveBeenCalledTimes(1);
    expect(asked).toEqual([]);
  });

  it('should_go_to_the_garden_on_cancel_when_nothing_is_behind', async () => {
    jest.mocked(router.canGoBack).mockReturnValueOnce(false);
    await renderForm();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(router.replace).toHaveBeenCalledWith('/garden');
  });

  it('should_read_in_japanese', async () => {
    serveAnswer(422, 'text_flagged');
    await renderForm('ja');

    await fireEvent.press(screen.getByRole('button', { name: '送る' }));

    expect(await screen.findByText('ここでは公開できない内容です。書き直しますか？')).toBeTruthy();
    expect(screen.getByText('Mochiの言葉を編集')).toBeTruthy();
    expect(screen.getByLabelText('ことば')).toBeTruthy();
    expect(screen.getByText('リンク、名前、連絡先は書けません。')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'キャンセル' })).toBeTruthy();
  });
});
