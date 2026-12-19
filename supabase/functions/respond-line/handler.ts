import { containsContactDetails } from '../_shared/contact-filter.ts';
import { moderateText, type Classifier } from '../_shared/moderation.ts';

export interface RespondLineDeps {
  /** Returns the signed-in user's id, or null when the token is missing or invalid. */
  userIdFromRequest(request: Request): Promise<string | null>;
  /** The plant's current owner, and whether the line is a draft that can still be answered. */
  findLine(lineId: string): Promise<{ ownerId: string; waiting: boolean } | null>;
  checkText: Classifier;
  /**
   * Both writes change the line only while it is still a waiting, unexpired
   * draft, and return false otherwise: that is what stops a second tap.
   * An edited body must already have passed the checks.
   */
  postDraft(lineId: string, editedBody?: string): Promise<boolean>;
  keepQuiet(lineId: string): Promise<boolean>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_EDIT_LENGTH = 120;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

type Answer =
  | { lineId: string; action: 'send' | 'keep_quiet' }
  | { lineId: string; action: 'edit'; body: string };

type BadRequest = 'line_id_required' | 'action_required' | 'body_required' | 'body_too_long';

function readAnswer(input: unknown): Answer | BadRequest {
  const { lineId, action, body } = (input ?? {}) as { lineId?: unknown; action?: unknown; body?: unknown };
  if (typeof lineId !== 'string' || !UUID.test(lineId)) {
    return 'line_id_required';
  }
  if (action === 'send' || action === 'keep_quiet') {
    return { lineId, action };
  }
  if (action !== 'edit') {
    return 'action_required';
  }
  const text = typeof body === 'string' ? body.trim() : '';
  if (text === '') {
    return 'body_required';
  }
  // Code points, as the database counts, so an emoji is one character.
  if ([...text].length > MAX_EDIT_LENGTH) {
    return 'body_too_long';
  }
  return { lineId, action, body: text };
}

/** Null when the edited text may be posted. */
async function refuseEdit(text: string, checkText: Classifier): Promise<Response | null> {
  // The refusal is the same for both checks and says nothing about why.
  const refused = () => json({ error: 'text_flagged' }, 422);
  if (containsContactDetails(text)) {
    return refused();
  }
  const verdict = await moderateText(text, checkText);
  if (verdict.allowed) {
    return null;
  }
  return verdict.reason === 'unavailable' ? json({ error: 'moderation_unavailable' }, 503) : refused();
}

const closed = () => json({ error: 'draft_closed' }, 409);

/** Writes the answer to a draft its owner may still answer. */
async function applyAnswer(answer: Answer, deps: RespondLineDeps): Promise<Response> {
  const { lineId } = answer;
  if (answer.action === 'keep_quiet') {
    return (await deps.keepQuiet(lineId)) ? json({ id: lineId, status: 'kept_quiet' }, 200) : closed();
  }
  const editedBody = answer.action === 'edit' ? answer.body : undefined;
  if (editedBody !== undefined) {
    const refusal = await refuseEdit(editedBody, deps.checkText);
    if (refusal !== null) {
      return refusal;
    }
  }
  return (await deps.postDraft(lineId, editedBody)) ? json({ id: lineId, status: 'posted' }, 200) : closed();
}

/** The owner's answer to a waiting draft: Send, Edit or Keep quiet. */
export function createRespondLineHandler(deps: RespondLineDeps) {
  return async (request: Request): Promise<Response> => {
    const userId = await deps.userIdFromRequest(request);
    if (userId === null) {
      return json({ error: 'unauthorized' }, 401);
    }

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return json({ error: 'invalid_json' }, 400);
    }

    const answer = readAnswer(input);
    if (typeof answer === 'string') {
      return json({ error: answer }, 400);
    }

    // A missing line answers like someone else's, so ids cannot be probed.
    const line = await deps.findLine(answer.lineId);
    if (line === null || line.ownerId !== userId) {
      return json({ error: 'forbidden' }, 403);
    }

    return line.waiting ? applyAnswer(answer, deps) : closed();
  };
}
