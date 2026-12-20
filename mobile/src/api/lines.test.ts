// Intent: the approved plan's draft card (vault/features/plant-voice.md, "On the garden").
import { http, HttpResponse } from 'msw';

import { server } from '../test/server';
import { SUPABASE_URL } from './config';
import { answerDraft, draftLine, fetchGardenLines } from './lines';

const PLANTS = `${SUPABASE_URL}/rest/v1/plants`;
const RESPOND = `${SUPABASE_URL}/functions/v1/respond-line`;
const DRAFT = `${SUPABASE_URL}/functions/v1/draft-line`;
const PLANT_ID = '11111111-1111-4111-8111-111111111111';
const LINE_ID = '33333333-3333-4333-8333-333333333333';
const EVENT_ID = '44444444-4444-4444-8444-444444444444';

describe('fetchGardenLines', () => {
  it('should_return_waiting_drafts_and_the_latest_sent_line_of_each_plant', async () => {
    server.use(
      http.get(PLANTS, () =>
        HttpResponse.json([
          {
            id: PLANT_ID,
            drafts: [{ id: LINE_ID, body: 'Oh, water.', event: { type: 'watered' } }],
            sent: [{ body: 'New pot, who is this?' }],
          },
        ]),
      ),
    );

    await expect(fetchGardenLines([PLANT_ID])).resolves.toEqual({
      drafts: [{ id: LINE_ID, plantId: PLANT_ID, body: 'Oh, water.', eventType: 'watered' }],
      said: { [PLANT_ID]: 'New pot, who is this?' },
    });
  });

  // The lines_current view reads a draft past its expiry as `expired`, so asking
  // for waiting ones is what keeps expired drafts off the screen.
  it('should_ask_only_for_waiting_drafts_and_the_newest_sent_line', async () => {
    let asked = new URLSearchParams();
    server.use(
      http.get(PLANTS, ({ request }) => {
        asked = new URL(request.url).searchParams;
        return HttpResponse.json([]);
      }),
    );

    await fetchGardenLines([PLANT_ID]);

    expect(Object.fromEntries(asked)).toMatchObject({
      id: `in.(${PLANT_ID})`,
      'drafts.status': 'eq.awaiting_owner',
      'drafts.moderation_status': 'eq.pass',
      'sent.status': 'eq.posted',
      'sent.order': 'posted_at.desc',
      'sent.limit': '1',
    });
  });

  it('should_throw_when_the_read_fails', async () => {
    server.use(http.get(PLANTS, () => HttpResponse.json({ message: 'boom' }, { status: 500 })));

    await expect(fetchGardenLines([PLANT_ID])).rejects.toThrow('draft.failed');
  });
});

describe('answerDraft', () => {
  it('should_send_the_line_id_and_action', async () => {
    let sent: unknown = null;
    server.use(
      http.post(RESPOND, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ id: LINE_ID, status: 'kept_quiet' });
      }),
    );

    await answerDraft({ lineId: LINE_ID, action: 'keep_quiet' });

    expect(sent).toEqual({ lineId: LINE_ID, action: 'keep_quiet' });
  });

  it.each([
    [409, 'draft.closed'],
    [503, 'draft.failed'],
  ])('should_throw_for_a_%i_answer', async (status, message) => {
    server.use(http.post(RESPOND, () => HttpResponse.json({ error: 'no' }, { status })));

    await expect(answerDraft({ lineId: LINE_ID, action: 'send' })).rejects.toThrow(message);
  });
});

// Intent: the approved plan's edit screen (mock 2); codes are respond-line's
// (vault/features/plant-voice.md, "Answering a draft").
describe('answerDraft with an edit', () => {
  const edit = { lineId: LINE_ID, action: 'edit', body: 'Oh, water. Okay, a little.' } as const;

  it('should_send_the_edited_text', async () => {
    let sent: unknown = null;
    server.use(
      http.post(RESPOND, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ id: LINE_ID, status: 'posted' });
      }),
    );

    await answerDraft(edit);

    expect(sent).toEqual({ lineId: LINE_ID, action: 'edit', body: 'Oh, water. Okay, a little.' });
  });

  it.each([
    [409, 'draft_closed', 'draft.closed'],
    [422, 'text_flagged', 'draft.refused'],
    [503, 'moderation_unavailable', 'draft.unavailable'],
    [500, 'boom', 'draft.failed'],
  ])('should_throw_for_a_%i_%s_answer_to_an_edit', async (status, error, message) => {
    server.use(http.post(RESPOND, () => HttpResponse.json({ error }, { status })));

    await expect(answerDraft(edit)).rejects.toThrow(message);
  });
});

describe('draftLine', () => {
  it('should_ask_for_a_draft_about_the_event', async () => {
    let sent: unknown = null;
    server.use(
      http.post(DRAFT, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ draft: { id: LINE_ID } }, { status: 201 });
      }),
    );

    await expect(draftLine(EVENT_ID)).resolves.toEqual({ draftId: LINE_ID });
    expect(sent).toEqual({ eventId: EVENT_ID });
  });

  it('should_return_no_draft_when_the_server_offers_none', async () => {
    server.use(http.post(DRAFT, () => HttpResponse.json({ draft: null, reason: 'slot_taken' })));

    await expect(draftLine(EVENT_ID)).resolves.toEqual({ draftId: null });
  });
});
