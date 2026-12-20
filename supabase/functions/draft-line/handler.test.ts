import { assertEquals } from '@std/assert';

import type { DraftResult, Language, LineFacts } from '../_shared/line-drafter.ts';
import { createDraftLineHandler, type DraftLineDeps, type EventToDraft, type NewLine } from './handler.ts';

// Intent: the approved plan for the draft function (vault/features/plant-voice.md, "Making a draft").
const EVENT_ID = '33333333-3333-4333-8333-333333333333';
const PLANT_ID = '11111111-1111-4111-8111-111111111111';
const OWNER_ID = '22222222-2222-4222-8222-222222222222';
const USAGE = { inputTokens: 400, outputTokens: 30 };
// 09:00 on 18 December in Tokyo.
const MORNING = '2026-12-18T00:00:00Z';

const EVENT: EventToDraft = {
  plantId: PLANT_ID,
  ownerId: OWNER_ID,
  type: 'watered',
  source: 'owner_log',
  voiceConsumed: false,
  occurredAt: '2026-12-17T23:50:00Z',
  timeZone: 'Asia/Tokyo',
  language: 'en',
  plantName: 'Mochi',
  species: 'pothos',
  stage: 'growing',
  temperament: 'easygoing',
  city: 'Tokyo',
};

const passed = (line: string): DraftResult => ({ ok: true, line, usage: USAGE });
const tooLong: DraftResult = { ok: false, reason: 'too_long', line: 'So very long.', usage: USAGE };

interface Options {
  event?: Partial<EventToDraft> | null;
  now?: string;
  userId?: string | null;
  drafts?: DraftResult[];
  labels?: (string | Error)[];
  callsAllowed?: number;
  takenSlot?: boolean;
  saveLoses?: boolean;
  recent?: { type: string; occurredAt: string }[];
}

function setup(options: Options = {}) {
  const seen = {
    facts: [] as { facts: LineFacts; language: Language }[],
    checked: [] as string[],
    saved: [] as NewLine[],
    slots: [] as string[],
    claims: 0,
  };
  const drafts = [...(options.drafts ?? [passed('Oh, water. I was not worried.')])];
  const labels = [...(options.labels ?? ['safe', 'safe'])];
  const deps: DraftLineDeps = {
    now: () => new Date(options.now ?? MORNING),
    userIdFromRequest: () => Promise.resolve(options.userId === undefined ? OWNER_ID : options.userId),
    findEvent: () => Promise.resolve(options.event === null ? null : { ...EVENT, ...options.event }),
    slotTaken: (_plantId, spokenDate, daypart) => {
      seen.slots.push(`${spokenDate} ${daypart}`);
      return Promise.resolve(options.takenSlot ?? false);
    },
    claimDraftCall: () => Promise.resolve(++seen.claims <= (options.callsAllowed ?? 6)),
    recentEvents: () => Promise.resolve(options.recent ?? []),
    draft: (facts, language) => {
      seen.facts.push({ facts, language });
      return Promise.resolve(drafts.shift()!);
    },
    checkText: (text) => {
      seen.checked.push(text);
      const label = labels.shift()!;
      return label instanceof Error ? Promise.reject(label) : Promise.resolve(label);
    },
    saveLine: (line) => {
      seen.saved.push(line);
      return Promise.resolve(options.saveLoses ? null : 'line-1');
    },
  };
  const call = async (body: unknown = { eventId: EVENT_ID }) => {
    const response = await createDraftLineHandler(deps)(
      new Request('http://localhost/draft-line', { method: 'POST', body: JSON.stringify(body) }),
    );
    return { status: response.status, body: await response.json() };
  };
  return { call, seen };
}

Deno.test('a passing draft is saved as waiting for the owner', async () => {
  const { call, seen } = setup();

  assertEquals(await call(), { status: 201, body: { draft: { id: 'line-1' } } });
  assertEquals(seen.saved, [{
    eventId: EVENT_ID,
    authorId: OWNER_ID,
    locale: 'en',
    daypart: 'morning',
    spokenDate: '2026-12-18',
    status: 'awaiting_owner',
    body: 'Oh, water. I was not worried.',
  }]);
  assertEquals(seen.checked, ['Oh, water. I was not worried.']);
});

// Tokyo is UTC+9, so each instant below is the local time named beside it.
for (
  const [now, local, slot] of [
    ['2026-12-17T19:00:00Z', '04:00', '2026-12-18 morning'],
    ['2026-12-18T02:59:00Z', '11:59', '2026-12-18 morning'],
    ['2026-12-18T03:00:00Z', '12:00', '2026-12-18 daytime'],
    ['2026-12-18T08:59:00Z', '17:59', '2026-12-18 daytime'],
    ['2026-12-18T09:00:00Z', '18:00', '2026-12-18 evening'],
    ['2026-12-18T15:00:00Z', '00:00 on the 19th', '2026-12-18 evening'],
    ['2026-12-18T18:59:00Z', '03:59 on the 19th', '2026-12-18 evening'],
  ]
) {
  Deno.test(`a draft at ${local} in the owner's time zone takes ${slot}`, async () => {
    const { call, seen } = setup({ now });

    await call();

    assertEquals(seen.slots, [slot]);
  });
}

Deno.test('the drafter is told the facts and nothing about the owner', async () => {
  const { call, seen } = setup({
    event: { language: 'ja', temperament: null },
    recent: [{ type: 'new_leaf', occurredAt: '2026-12-15T03:00:00Z' }, { type: 'memorial', occurredAt: MORNING }],
  });

  await call();

  assertEquals(seen.facts, [{
    language: 'ja',
    facts: {
      plantName: 'Mochi',
      species: 'pothos',
      stage: 'growing',
      temperament: null,
      city: 'Tokyo',
      // Logged at 08:50 in Tokyo, which is already the 18th there.
      event: { type: 'watered', daysAgo: 0 },
      recentEvents: [{ type: 'new_leaf', daysAgo: 3 }],
    },
  }]);
});

Deno.test('a request without a signed-in user is refused', async () => {
  const { call, seen } = setup({ userId: null });

  assertEquals((await call()).status, 401);
  assertEquals(seen.claims, 0);
});

Deno.test('a request without an event id is refused', async () => {
  const { call } = setup();

  assertEquals(await call({ eventId: 'mochi' }), { status: 400, body: { error: 'event_id_required' } });
});

for (const [name, event] of [['a missing event', null], ["someone else's event", { ownerId: 'someone-else' }]] as const) {
  Deno.test(`${name} is forbidden`, async () => {
    const { call, seen } = setup({ event });

    assertEquals(await call(), { status: 403, body: { error: 'forbidden' } });
    assertEquals(seen.claims, 0);
  });
}

for (
  const [name, event] of [
    ['an event the owner did not log', { source: 'weather' }],
    ['an event already used', { voiceConsumed: true }],
    ['an event type the drafter has no words for', { type: 'memorial' }],
  ] as const
) {
  Deno.test(`${name} is not drafted`, async () => {
    const { call, seen } = setup({ event });

    assertEquals(await call(), { status: 409, body: { error: 'event_not_draftable' } });
    assertEquals(seen.claims, 0);
  });
}

Deno.test('a part of the day that has a line makes no drafting call', async () => {
  const { call, seen } = setup({ takenSlot: true });

  assertEquals(await call(), { status: 200, body: { draft: null, reason: 'slot_taken' } });
  assertEquals(seen.claims, 0);
  assertEquals(seen.facts, []);
});

Deno.test('losing the part of the day while drafting offers nothing', async () => {
  const { call } = setup({ saveLoses: true });

  assertEquals(await call(), { status: 200, body: { draft: null, reason: 'slot_taken' } });
});

Deno.test('a spent daily ceiling makes no drafting call', async () => {
  const { call, seen } = setup({ callsAllowed: 0 });

  assertEquals(await call(), { status: 200, body: { draft: null, reason: 'daily_limit' } });
  assertEquals(seen.facts, []);
  assertEquals(seen.saved, []);
});

Deno.test('a draft that fails a code check is made again once', async () => {
  const { call, seen } = setup({ drafts: [tooLong, passed('Water. Good.')] });

  assertEquals((await call()).status, 201);
  assertEquals(seen.claims, 2);
  assertEquals(seen.checked, ['Water. Good.']);
});

Deno.test('a draft the text check refuses is made again once', async () => {
  const { call, seen } = setup({ drafts: [passed('Rude.'), passed('Water. Good.')], labels: ['unsafe', 'safe'] });

  assertEquals((await call()).status, 201);
  assertEquals(seen.saved.map((line) => line.body), ['Water. Good.']);
});

Deno.test('two failed drafts save a dropped row that holds neither text', async () => {
  const { call, seen } = setup({ drafts: [passed('Rude.'), tooLong], labels: ['unsafe'] });

  assertEquals(await call(), { status: 200, body: { draft: null, reason: 'dropped' } });
  assertEquals(seen.claims, 2);
  assertEquals(seen.saved.map((line) => [line.status, line.body]), [['dropped', '[dropped]']]);
});

Deno.test('the ceiling also stops the second attempt', async () => {
  const { call, seen } = setup({ drafts: [tooLong], callsAllowed: 1 });

  assertEquals(await call(), { status: 200, body: { draft: null, reason: 'dropped' } });
  assertEquals(seen.facts.length, 1);
});

Deno.test('an unavailable text check holds the draft and saves nothing', async () => {
  const { call, seen } = setup({ labels: [new Error('overloaded')] });

  assertEquals(await call(), { status: 503, body: { error: 'moderation_unavailable' } });
  assertEquals(seen.saved, []);
  assertEquals(seen.claims, 1);
});

Deno.test('an unavailable drafter saves nothing', async () => {
  const { call, seen } = setup({ drafts: [{ ok: false, reason: 'unavailable', status: 529 }] });

  assertEquals(await call(), { status: 503, body: { error: 'drafter_unavailable' } });
  assertEquals(seen.saved, []);
});
