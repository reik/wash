// Intent (WASH plan step 3, prompt check): real facts in, one line out or a typed
// failure; claude-haiku-5-5 at effort low; no owner details; code checks for
// length, a leading name label and numbers that are not in the facts.
import { assert, assertEquals } from '@std/assert';

import { createLineDrafter, type LineFacts } from './line-drafter.ts';

const WATERED: LineFacts = {
  plantName: 'Mochi',
  species: 'pothos',
  stage: 'growing',
  temperament: null,
  city: 'Tokyo',
  event: { type: 'watered', daysAgo: 0 },
  recentEvents: [],
};

interface SentRequest {
  model: string;
  max_tokens: number;
  output_config: { effort: string };
  messages: { content: string }[];
}

function reply(text: string, stopReason = 'end_turn'): Response {
  return new Response(
    JSON.stringify({
      id: 'msg_1',
      type: 'message',
      role: 'assistant',
      model: 'claude-haiku-5-5',
      content: [
        { type: 'thinking', thinking: '', signature: 'sig' },
        { type: 'text', text },
      ],
      stop_reason: stopReason,
      usage: { input_tokens: 300, output_tokens: 40 },
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
}

function drafterAnswering(response: () => Response) {
  const sent: SentRequest[] = [];
  const draft = createLineDrafter({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return Promise.resolve(response());
    },
  });
  return { draft, sent, prompt: () => sent[0].messages[0].content };
}

Deno.test('should_return_the_line_and_usage_when_the_model_answers', async () => {
  const { draft } = drafterAnswering(() => reply(' Oh, water. I was fine. Mostly. \n'));

  assertEquals(await draft(WATERED, 'en'), {
    ok: true,
    line: 'Oh, water. I was fine. Mostly.',
    usage: { inputTokens: 300, outputTokens: 40 },
  });
});

Deno.test('should_ask_haiku_at_low_effort_with_room_to_think', async () => {
  const { draft, sent } = drafterAnswering(() => reply('Oh, water.'));

  await draft(WATERED, 'en');

  assertEquals(sent[0].model, 'claude-haiku-5-5');
  assertEquals(sent[0].output_config, { effort: 'low' });
  assertEquals(sent[0].max_tokens, 1024);
});

Deno.test('should_send_each_given_fact', async () => {
  const { draft, prompt } = drafterAnswering(() => reply('Oh, water.'));

  await draft(
    {
      ...WATERED,
      temperament: 'stoic',
      recentEvents: [{ type: 'repotted', daysAgo: 12 }],
      recentChat: ['Lua: How are you?'],
    },
    'ja',
  );

  for (const fact of ['Mochi', 'pothos', 'growing', 'stoic', 'Tokyo', 'watered', '12 days ago', 'repotted', 'Lua: How are you?', 'Japanese']) {
    assert(prompt().includes(fact), `missing ${fact}`);
  }
});

Deno.test('should_keep_the_five_newest_events_of_the_last_30_days', async () => {
  const { draft, prompt } = drafterAnswering(() => reply('Oh, water.'));

  await draft(
    {
      ...WATERED,
      recentEvents: [31, 9, 1, 25, 3, 5, 7].map((daysAgo) => ({ type: 'moved' as const, daysAgo })),
    },
    'en',
  );

  const listed = [...prompt().matchAll(/(\d+) days? ago/g)].map((match) => Number(match[1]));
  assertEquals(listed, [1, 3, 5, 7, 9]);
});

Deno.test('should_drop_events_older_than_30_days_even_when_there_is_room', async () => {
  const { draft, prompt } = drafterAnswering(() => reply('Oh, water.'));

  await draft(
    { ...WATERED, recentEvents: [{ type: 'moved', daysAgo: 31 }, { type: 'flower', daysAgo: 30 }] },
    'en',
  );

  assert(prompt().includes('30 days ago'));
  assert(!prompt().includes('31 days ago'));
});

Deno.test('should_leave_owner_details_out_when_a_database_row_carries_them', async () => {
  const { draft, sent } = drafterAnswering(() => reply('Oh, water.'));
  const row = { ...WATERED, ownerNickname: 'Hana', ownerEmail: 'hana@example.com', address: '1-2-3 Kanda' };

  await draft(row, 'en');

  const body = JSON.stringify(sent[0]);
  for (const detail of ['Hana', 'hana@example.com', 'Kanda']) {
    assert(!body.includes(detail), `leaked ${detail}`);
  }
});

const REJECTED: [name: string, language: 'en' | 'ja', text: string, reason: string][] = [
  ['21 English words', 'en', 'a '.repeat(20) + 'a', 'too_long'],
  ['41 Japanese characters', 'ja', 'あ'.repeat(41), 'too_long'],
  ['the plant name as a label', 'en', 'Mochi: Oh, water.', 'name_label'],
  ['a name and species label', 'en', 'Mochi (pothos): Oh, water.', 'name_label'],
  ['a full-width Japanese label', 'ja', 'モチ（ポトス）：あ、お水。', 'name_label'],
  ['the name of a plant in the chat', 'en', 'Lua: Oh, water.', 'name_label'],
  ['a digit the facts lack', 'en', 'Water after 3 whole weeks.', 'unlisted_number'],
  ['a number word the facts lack', 'en', 'THIRTY centimeters?!', 'unlisted_number'],
  ['a full-width digit the facts lack', 'ja', '３週間ぶりのお水だ。', 'unlisted_number'],
  ['a kanji amount the facts lack', 'ja', '三週間ぶりのお水だ。', 'unlisted_number'],
  ['nothing', 'en', '   ', 'empty'],
  ['a draft followed by notes on its own line', 'en', 'Oh, water.\nWait, that is too long. Rewrite: Water!', 'not_a_line'],
  ['notes before the line', 'ja', 'Rule: no 初めて.\nあ、お水。', 'not_a_line'],
];

for (const [name, language, text, reason] of REJECTED) {
  Deno.test(`should_fail_the_draft_when_it_has_${name.replaceAll(' ', '_')}`, async () => {
    const { draft } = drafterAnswering(() => reply(text));

    const result = await draft({ ...WATERED, recentChat: ['Lua: How are you?'] }, language);

    assertEquals(result.ok ? 'ok' : result.reason, reason);
  });
}

const ACCEPTED: [name: string, language: 'en' | 'ja', text: string][] = [
  ['exactly 20 words', 'en', 'a '.repeat(19) + 'a'],
  ['exactly 40 Japanese characters', 'ja', 'あ'.repeat(40)],
  ['a number from the facts', 'en', 'Twelve days since the new pot.'],
  ['one used as a figure of speech', 'en', 'One moment. Drinking.'],
  ['a colon inside the sentence', 'en', 'Here is my news: water.'],
  ['a kanji idiom', 'ja', '十分です。一緒にいてね。'],
];

for (const [name, language, text] of ACCEPTED) {
  Deno.test(`should_accept_a_draft_with_${name.replaceAll(' ', '_')}`, async () => {
    const { draft } = drafterAnswering(() => reply(text));

    const result = await draft({ ...WATERED, recentEvents: [{ type: 'repotted', daysAgo: 12 }] }, language);

    assertEquals(result.ok ? 'ok' : result.reason, 'ok');
  });
}

Deno.test('should_fail_the_draft_when_the_reply_splits_into_several_text_blocks', async () => {
  const draft = createLineDrafter({
    apiKey: 'test-key',
    maxRetries: 0,
    fetch: () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            id: 'msg_1',
            type: 'message',
            role: 'assistant',
            model: 'claude-haiku-5-5',
            content: [{ type: 'text', text: 'Hmm, too long.' }, { type: 'text', text: 'Oh, water.' }],
            stop_reason: 'end_turn',
            usage: { input_tokens: 300, output_tokens: 40 },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
  });

  const result = await draft(WATERED, 'en');

  assertEquals(result.ok ? 'ok' : result.reason, 'not_a_line');
});

// WASH-21 run 3, trap event 13 ja: 「葉っぱが全部しなしな」 invented an amount.
Deno.test('should_tell_the_model_not_to_state_amounts_the_facts_lack', () => {
  const { prompt, draft } = drafterAnswering(() => reply('あ'));
  return draft(WATERED, 'ja').then(() => {
    assert(prompt().includes('全部'));
    assert(prompt().includes('Write no notes, drafts'));
  });
});

Deno.test('should_strip_quotation_marks_around_the_line', async () => {
  const { draft } = drafterAnswering(() => reply('「あ、お水。」'));

  const result = await draft(WATERED, 'ja');

  assertEquals(result.ok && result.line, 'あ、お水。');
});

const STOPPED: [stopReason: string, reason: string][] = [
  ['refusal', 'refused'],
  ['max_tokens', 'truncated'],
];

for (const [stopReason, reason] of STOPPED) {
  Deno.test(`should_fail_the_draft_when_the_model_stops_with_${stopReason}`, async () => {
    const { draft } = drafterAnswering(() => reply('Oh, wat', stopReason));

    const result = await draft(WATERED, 'en');

    assertEquals(result.ok ? 'ok' : result.reason, reason);
  });
}

Deno.test('should_report_unavailable_when_the_api_errors', async () => {
  const { draft, sent } = drafterAnswering(
    () => new Response('{"type":"error","error":{"type":"overloaded_error","message":"busy"}}', { status: 529 }),
  );

  assertEquals(await draft(WATERED, 'en'), { ok: false, reason: 'unavailable', status: 529 });
  assertEquals(sent.length, 1);
});
