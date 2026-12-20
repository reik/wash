import type { Language, LineFacts } from '../../supabase/functions/_shared/line-drafter.ts';

/** The captain-approved ceiling for the whole check, first run and revision together. */
export const MAX_CALLS = 60;

export interface CheckEvent {
  id: number;
  trap: boolean;
  facts: LineFacts;
}

export interface Call {
  event: CheckEvent;
  language: Language;
}

/** `only` is a list such as "4:en,9:ja"; without it every event runs in both languages. */
export function planCalls(events: CheckEvent[], only: string | undefined, alreadyMade: number): Call[] {
  const every = events.flatMap((event) => (['en', 'ja'] as const).map((language) => ({ event, language })));
  const wanted = only?.split(',');
  const calls = wanted
    ? wanted.map((key) => {
      const call = every.find(({ event, language }) => `${event.id}:${language}` === key);
      if (!call) {
        throw new Error(`no such event and language: ${key}`);
      }
      return call;
    })
    : every;
  if (alreadyMade + calls.length > MAX_CALLS) {
    throw new Error(`${alreadyMade} calls made and ${calls.length} planned would pass the limit of ${MAX_CALLS}`);
  }
  return calls;
}
