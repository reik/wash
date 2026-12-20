import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { supabase } from './supabase';

const GardenLinesSchema = z.array(
  z.object({
    id: z.uuid(),
    drafts: z.array(
      z.object({ id: z.uuid(), body: z.string(), event: z.object({ type: z.string() }).nullable() }),
    ),
    sent: z.array(z.object({ body: z.string() })),
  }),
);

const DraftLineResponseSchema = z.object({ draft: z.object({ id: z.uuid() }).nullable() });

export interface WaitingDraft {
  id: string;
  plantId: string;
  body: string;
  /** The logged event the line is about. */
  eventType: string | null;
}

export interface GardenLines {
  drafts: WaitingDraft[];
  /** Each plant's latest sent line, by plant id. A plant without one has no entry. */
  said: Record<string, string>;
}

/** The waiting drafts and latest sent lines of the owner's plants, one call. */
export async function fetchGardenLines(plantIds: string[]): Promise<GardenLines> {
  const { data, error } = await supabase
    .from('plants')
    .select('id, drafts:lines_current(id, body, event:plant_events(type)), sent:lines_current(body)')
    .in('id', plantIds)
    .eq('drafts.status', 'awaiting_owner')
    .eq('drafts.moderation_status', 'pass')
    .order('created_at', { referencedTable: 'drafts' })
    .eq('sent.status', 'posted')
    .eq('sent.moderation_status', 'pass')
    .order('posted_at', { referencedTable: 'sent', ascending: false })
    .limit(1, { referencedTable: 'sent' });

  if (error) {
    throw new Error('draft.failed');
  }

  const plants = GardenLinesSchema.parse(data);
  return {
    drafts: plants.flatMap((plant) =>
      plant.drafts.map(({ id, body, event }) => ({ id, plantId: plant.id, body, eventType: event?.type ?? null })),
    ),
    said: Object.fromEntries(plants.flatMap((plant) => plant.sent.map((line) => [plant.id, line.body]))),
  };
}

export type AnswerDraftInput =
  | { lineId: string; action: 'send' | 'keep_quiet' }
  | { lineId: string; action: 'edit'; body: string };

/** Only an edit is checked again, so only an edit can be refused or left unchecked. */
function answerError(status: number | null, action: AnswerDraftInput['action']): string {
  if (status === 409) {
    return 'draft.closed';
  }
  if (action === 'edit' && status === 422) {
    return 'draft.refused';
  }
  return action === 'edit' && status === 503 ? 'draft.unavailable' : 'draft.failed';
}

/** Answers a waiting draft. `draft.closed` means it no longer waits. */
export async function answerDraft(input: AnswerDraftInput): Promise<void> {
  const { error } = await supabase.functions.invoke('respond-line', { body: input });

  if (error) {
    const status = error instanceof FunctionsHttpError ? error.context.status : null;
    throw new Error(answerError(status, input.action));
  }
}

/** Asks the plant to draft a line about a logged event. The server may offer none. */
export async function draftLine(eventId: string): Promise<{ draftId: string | null }> {
  const { data, error } = await supabase.functions.invoke('draft-line', { body: { eventId } });

  if (error) {
    throw new Error('draft.failed');
  }

  return { draftId: DraftLineResponseSchema.parse(data).draft?.id ?? null };
}
