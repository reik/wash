import { createClient } from '@supabase/supabase-js';

import { createClaudeClassifier } from '../_shared/claude-classifier.ts';
import { createRespondLineHandler, type RespondLineDeps } from './handler.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const anon = createClient(url, anonKey, { auth: { persistSession: false } });
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

// One UPDATE that carries its own condition, so of two taps only one matches.
async function answerDraft(lineId: string, change: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await admin
    .from('lines')
    .update(change)
    .eq('id', lineId)
    .eq('status', 'awaiting_owner')
    .eq('moderation_status', 'pass')
    .gt('expires_at', new Date().toISOString())
    .select('id');
  if (error) {
    throw error;
  }
  return data.length === 1;
}

const deps: RespondLineDeps = {
  async userIdFromRequest(request) {
    const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    if (token === '') {
      return null;
    }
    const { data, error } = await anon.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  },

  async findLine(lineId) {
    // lines_current reads a draft past its expiry as expired.
    const { data, error } = await admin
      .from('lines_current')
      .select('status, moderation_status, plants (owner_id)')
      .eq('id', lineId)
      .maybeSingle();
    if (error) {
      throw error;
    }
    if (data === null) {
      return null;
    }
    const plant = data.plants as unknown as { owner_id: string };
    // The same conditions as answerDraft's update.
    const waiting = data.status === 'awaiting_owner' && data.moderation_status === 'pass';
    return { ownerId: plant.owner_id, waiting };
  },

  checkText: createClaudeClassifier({
    apiKey: Deno.env.get('ANTHROPIC_API_KEY') ?? '',
    fetchImpl: fetch,
  }),

  postDraft(lineId, editedBody) {
    const now = new Date().toISOString();
    // draft_body is left alone, so the AI's text survives an edit.
    const edit = editedBody === undefined ? {} : { body: editedBody, moderation_checked_at: now };
    return answerDraft(lineId, { status: 'posted', posted_at: now, ...edit });
  },

  keepQuiet: (lineId) => answerDraft(lineId, { status: 'kept_quiet' }),
};

Deno.serve(createRespondLineHandler(deps));
