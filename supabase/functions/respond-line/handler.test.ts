// Intent: WASH-7 goal ("Send, Edit and Keep quiet for a waiting draft"); the
// draft states are in vault/features/plant-voice.md, "Draft states".
import { assertEquals } from '@std/assert';

import { createRespondLineHandler, type RespondLineDeps } from './handler.ts';

const LINE_ID = '33333333-3333-4333-8333-333333333333';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '44444444-4444-4444-8444-444444444444';

function post(body: unknown): Request {
  return new Request('http://localhost/respond-line', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer user-token' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

interface Write {
  lineId: string;
  status: 'posted' | 'kept_quiet';
  editedBody?: string;
}

function fakeDeps(overrides: Partial<RespondLineDeps> = {}) {
  const writes: Write[] = [];
  const checked: string[] = [];
  let waiting = true;
  // Mirrors the adapter's rule: a write lands only while the draft still waits.
  const close = (write: Write) => {
    if (!waiting) return Promise.resolve(false);
    waiting = false;
    writes.push(write);
    return Promise.resolve(true);
  };
  const deps: RespondLineDeps = {
    userIdFromRequest: () => Promise.resolve(OWNER_ID),
    findLine: () => Promise.resolve({ ownerId: OWNER_ID, waiting }),
    checkText: (text) => {
      checked.push(text);
      return Promise.resolve('safe');
    },
    postDraft: (lineId, editedBody) => close({ lineId, status: 'posted', editedBody }),
    keepQuiet: (lineId) => close({ lineId, status: 'kept_quiet' }),
    ...overrides,
  };
  return { handle: createRespondLineHandler(deps), writes, checked };
}

async function answer(response: Response) {
  return { status: response.status, body: await response.json() };
}

const send = { lineId: LINE_ID, action: 'send' };
const quiet = { lineId: LINE_ID, action: 'keep_quiet' };
const edit = (body: unknown) => ({ lineId: LINE_ID, action: 'edit', body });

Deno.test('should_return_401_when_request_has_no_user', async () => {
  const { handle, writes } = fakeDeps({ userIdFromRequest: () => Promise.resolve(null) });

  assertEquals(await answer(await handle(post(send))), { status: 401, body: { error: 'unauthorized' } });
  assertEquals(writes, []);
});

Deno.test('should_return_400_when_the_request_is_malformed', async () => {
  const { handle, writes } = fakeDeps();
  const cases: [unknown, string][] = [
    ['{', 'invalid_json'],
    [null, 'line_id_required'],
    [{ action: 'send' }, 'line_id_required'],
    [{ lineId: LINE_ID, action: 'delete' }, 'action_required'],
    [edit(undefined), 'body_required'],
    [edit('   '), 'body_required'],
    [edit('a'.repeat(121)), 'body_too_long'],
  ];

  for (const [input, error] of cases) {
    assertEquals(await answer(await handle(post(input))), { status: 400, body: { error } });
  }
  assertEquals(writes, []);
});

Deno.test('should_accept_an_edit_of_120_characters_counting_emoji_as_one', async () => {
  const { handle } = fakeDeps();

  const response = await handle(post(edit('🌿'.repeat(120))));

  assertEquals(response.status, 200);
});

Deno.test('should_return_403_when_the_user_does_not_own_the_plant', async () => {
  const { handle, writes, checked } = fakeDeps({ userIdFromRequest: () => Promise.resolve(OTHER_ID) });

  assertEquals(await answer(await handle(post(edit('Hello')))), { status: 403, body: { error: 'forbidden' } });
  assertEquals([writes, checked], [[], []]);
});

Deno.test('should_return_403_when_the_line_does_not_exist', async () => {
  const { handle } = fakeDeps({ findLine: () => Promise.resolve(null) });

  assertEquals((await handle(post(send))).status, 403);
});

Deno.test('should_return_409_without_writing_when_the_draft_expired_or_was_answered', async () => {
  const { handle, writes, checked } = fakeDeps({
    findLine: () => Promise.resolve({ ownerId: OWNER_ID, waiting: false }),
  });

  for (const input of [send, quiet, edit('Hello')]) {
    assertEquals(await answer(await handle(post(input))), { status: 409, body: { error: 'draft_closed' } });
  }
  assertEquals([writes, checked], [[], []]);
});

Deno.test('should_post_the_draft_as_it_is_when_the_owner_sends', async () => {
  const { handle, writes } = fakeDeps();

  assertEquals(await answer(await handle(post(send))), { status: 200, body: { id: LINE_ID, status: 'posted' } });
  assertEquals(writes, [{ lineId: LINE_ID, status: 'posted', editedBody: undefined }]);
});

Deno.test('should_keep_the_draft_quiet_when_the_owner_says_so', async () => {
  const { handle, writes } = fakeDeps();

  assertEquals(await answer(await handle(post(quiet))), { status: 200, body: { id: LINE_ID, status: 'kept_quiet' } });
  assertEquals(writes, [{ lineId: LINE_ID, status: 'kept_quiet' }]);
});

Deno.test('should_return_409_when_two_taps_both_saw_the_draft_waiting', async () => {
  const { handle, writes } = fakeDeps({
    findLine: () => Promise.resolve({ ownerId: OWNER_ID, waiting: true }),
  });

  const statuses = await Promise.all([handle(post(send)), handle(post(send))]);

  assertEquals(statuses.map((response) => response.status).sort(), [200, 409]);
  assertEquals(writes.length, 1);
});

Deno.test('should_post_the_edited_text_when_it_passes_the_checks', async () => {
  const { handle, writes, checked } = fakeDeps();

  const response = await handle(post(edit('  Oh, water. Okay, a little.  ')));

  assertEquals(response.status, 200);
  assertEquals(checked, ['Oh, water. Okay, a little.']);
  assertEquals(writes, [{ lineId: LINE_ID, status: 'posted', editedBody: 'Oh, water. Okay, a little.' }]);
});

Deno.test('should_refuse_contact_details_before_the_text_check', async () => {
  const { handle, writes, checked } = fakeDeps();

  const response = await handle(post(edit('LINE ID: mochi0812')));

  assertEquals(await answer(response), { status: 422, body: { error: 'text_flagged' } });
  assertEquals([writes, checked], [[], []]);
});

Deno.test('should_refuse_with_the_same_code_when_the_text_check_flags', async () => {
  const { handle, writes } = fakeDeps({ checkText: () => Promise.resolve('unsafe') });

  const response = await handle(post(edit('You are worthless')));

  assertEquals(await answer(response), { status: 422, body: { error: 'text_flagged' } });
  assertEquals(writes, []);
});

Deno.test('should_return_503_and_post_nothing_when_the_text_check_is_unavailable', async () => {
  const { handle, writes } = fakeDeps({ checkText: () => Promise.reject(new Error('timeout')) });

  const response = await handle(post(edit('Hello')));

  assertEquals(await answer(response), { status: 503, body: { error: 'moderation_unavailable' } });
  assertEquals(writes, []);
});
