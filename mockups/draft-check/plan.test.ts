// Intent (WASH plan step 3, prompt check): the live check is at most 60 calls,
// one run of 40 and at most 20 after a prompt revision.
import { assertEquals, assertThrows } from '@std/assert';

import events from './events.json' with { type: 'json' };
import { type CheckEvent, planCalls } from './plan.ts';

const EVENTS = events as CheckEvent[];

Deno.test('should_plan_40_calls_when_every_event_runs_in_both_languages', () => {
  assertEquals(planCalls(EVENTS, undefined, 0).length, 40);
});

Deno.test('should_refuse_a_second_full_run', () => {
  assertThrows(() => planCalls(EVENTS, undefined, 40), Error, 'limit of 60');
});

Deno.test('should_plan_only_the_named_calls_after_a_revision', () => {
  const calls = planCalls(EVENTS, '9:ja,4:en', 40);

  assertEquals(calls.map(({ event, language }) => `${event.id}:${language}`), ['9:ja', '4:en']);
});
