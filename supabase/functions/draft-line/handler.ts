import type { DraftResult, Language, LineFacts, OwnerLogType } from '../_shared/line-drafter.ts';
import { moderateText, type Classifier } from '../_shared/moderation.ts';

export interface EventToDraft {
  plantId: string;
  ownerId: string;
  type: string;
  source: string;
  voiceConsumed: boolean;
  occurredAt: string;
  timeZone: string;
  language: Language;
  plantName: string;
  species: string | null;
  stage: LineFacts['stage'];
  temperament: LineFacts['temperament'];
  city: string;
}

export type Daypart = 'morning' | 'daytime' | 'evening';

export interface NewLine {
  eventId: string;
  authorId: string;
  locale: Language;
  daypart: Daypart;
  spokenDate: string;
  status: 'awaiting_owner' | 'dropped';
  body: string;
}

export interface DraftLineDeps {
  now(): Date;
  /** Returns the signed-in user's id, or null when the token is missing or invalid. */
  userIdFromRequest(request: Request): Promise<string | null>;
  findEvent(eventId: string): Promise<EventToDraft | null>;
  /** Whether that part of the day already has a waiting or sent line. */
  slotTaken(plantId: string, spokenDate: string, daypart: Daypart): Promise<boolean>;
  /** Counts one drafting call against the plant's daily ceiling; false once it is spent. */
  claimDraftCall(plantId: string): Promise<boolean>;
  /** The plant's latest owner-log events since the given time, other than the one being drafted. */
  recentEvents(plantId: string, since: string, exceptEventId: string): Promise<{ type: string; occurredAt: string }[]>;
  draft(facts: LineFacts, language: Language): Promise<DraftResult>;
  checkText: Classifier;
  /**
   * Saves the line and marks its event used, together or not at all. Returns
   * null when the event was already used or the part of the day was taken.
   */
  saveLine(line: NewLine): Promise<string | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ATTEMPTS = 2;
// The plant's owner can read every row, so a failed draft's text is never stored.
const DROPPED_BODY = '[dropped]';
const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 30;

// The log types the drafter has words for.
const DRAFTABLE: Record<OwnerLogType, true> = {
  watered: true,
  repotted: true,
  moved: true,
  new_leaf: true,
  flower: true,
  droop: true,
  leaning: true,
  owner_away: true,
};

function isDraftable(type: string): type is OwnerLogType {
  return Object.hasOwn(DRAFTABLE, type);
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const noDraft = (reason: 'slot_taken' | 'daily_limit' | 'dropped') => json({ draft: null, reason }, 200);

/** The calendar date and hour on a clock in that time zone. */
function localTime(instant: Date, timeZone: string): { date: string; hour: number } {
  // en-CA writes dates as YYYY-MM-DD.
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((found) => found.type === type)!.value;
  return { date: `${part('year')}-${part('month')}-${part('day')}`, hour: Number(part('hour')) };
}

function daypartAt(now: Date, timeZone: string): { daypart: Daypart; spokenDate: string } {
  const { date, hour } = localTime(now, timeZone);
  // The hours before 04:00 end the evening that began the day before, so they
  // carry its date: otherwise one evening could hold two lines.
  if (hour < 4) {
    return { daypart: 'evening', spokenDate: new Date(Date.parse(date) - DAY_MS).toISOString().slice(0, 10) };
  }
  return { daypart: hour < 12 ? 'morning' : hour < 18 ? 'daytime' : 'evening', spokenDate: date };
}

async function gatherFacts(deps: DraftLineDeps, eventId: string, event: EventToDraft, type: OwnerLogType) {
  const now = deps.now();
  const today = Date.parse(localTime(now, event.timeZone).date);
  const daysAgo = (at: string) =>
    Math.max(0, Math.round((today - Date.parse(localTime(new Date(at), event.timeZone).date)) / DAY_MS));
  const since = new Date(now.getTime() - RECENT_DAYS * DAY_MS).toISOString();
  const recent = await deps.recentEvents(event.plantId, since, eventId);
  const facts: LineFacts = {
    plantName: event.plantName,
    species: event.species,
    stage: event.stage,
    temperament: event.temperament,
    city: event.city,
    event: { type, daysAgo: daysAgo(event.occurredAt) },
    recentEvents: recent.flatMap((past) =>
      isDraftable(past.type) ? [{ type: past.type, daysAgo: daysAgo(past.occurredAt) }] : []
    ),
  };
  return facts;
}

type Attempt =
  | { outcome: 'passed'; line: string }
  | { outcome: 'failed' | 'daily_limit' | 'drafter_unavailable' | 'moderation_unavailable' };

async function attemptDraft(deps: DraftLineDeps, plantId: string, facts: LineFacts, language: Language): Promise<Attempt> {
  if (!(await deps.claimDraftCall(plantId))) {
    return { outcome: 'daily_limit' };
  }
  const drafted = await deps.draft(facts, language);
  if (!drafted.ok) {
    return { outcome: drafted.reason === 'unavailable' ? 'drafter_unavailable' : 'failed' };
  }
  const verdict = await moderateText(drafted.line, deps.checkText);
  if (verdict.allowed) {
    return { outcome: 'passed', line: drafted.line };
  }
  return { outcome: verdict.reason === 'unavailable' ? 'moderation_unavailable' : 'failed' };
}

/** One draft, and one more if it fails a check. */
async function draftWithRetry(deps: DraftLineDeps, plantId: string, facts: LineFacts, language: Language) {
  let result: Attempt = await attemptDraft(deps, plantId, facts, language);
  for (let made = 1; made < ATTEMPTS && result.outcome === 'failed'; made++) {
    const next = await attemptDraft(deps, plantId, facts, language);
    // A failed draft that the ceiling stops from being made again is still a failed draft.
    if (next.outcome === 'daily_limit') {
      break;
    }
    result = next;
  }
  return result;
}

async function draftFor(deps: DraftLineDeps, eventId: string, event: EventToDraft, type: OwnerLogType) {
  const slot = daypartAt(deps.now(), event.timeZone);
  if (await deps.slotTaken(event.plantId, slot.spokenDate, slot.daypart)) {
    return noDraft('slot_taken');
  }

  const facts = await gatherFacts(deps, eventId, event, type);
  const result = await draftWithRetry(deps, event.plantId, facts, event.language);
  if (result.outcome === 'daily_limit') {
    return noDraft('daily_limit');
  }
  if (result.outcome === 'drafter_unavailable' || result.outcome === 'moderation_unavailable') {
    return json({ error: result.outcome }, 503);
  }

  const passed = result.outcome === 'passed';
  const id = await deps.saveLine({
    eventId,
    authorId: event.ownerId,
    locale: event.language,
    ...slot,
    status: passed ? 'awaiting_owner' : 'dropped',
    body: result.outcome === 'passed' ? result.line : DROPPED_BODY,
  });
  if (!passed) {
    return noDraft('dropped');
  }
  return id === null ? noDraft('slot_taken') : json({ draft: { id } }, 201);
}

async function readEventId(request: Request): Promise<string | null> {
  const input = await request.json().catch(() => null);
  const eventId = (input as { eventId?: unknown } | null)?.eventId;
  return typeof eventId === 'string' && UUID.test(eventId) ? eventId : null;
}

/** Drafts a line about an event its plant's owner logged, for that owner to answer. */
export function createDraftLineHandler(deps: DraftLineDeps) {
  return async (request: Request): Promise<Response> => {
    const userId = await deps.userIdFromRequest(request);
    if (userId === null) {
      return json({ error: 'unauthorized' }, 401);
    }

    const eventId = await readEventId(request);
    if (eventId === null) {
      return json({ error: 'event_id_required' }, 400);
    }

    // A missing event answers like someone else's, so ids cannot be probed.
    const event = await deps.findEvent(eventId);
    if (event === null || event.ownerId !== userId) {
      return json({ error: 'forbidden' }, 403);
    }
    if (event.source !== 'owner_log' || event.voiceConsumed || !isDraftable(event.type)) {
      return json({ error: 'event_not_draftable' }, 409);
    }

    return draftFor(deps, eventId, event, event.type);
  };
}
