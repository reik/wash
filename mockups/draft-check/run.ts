/**
 * Live check of the line drafter (vault/experiments/line-draft-check.md).
 * Each call is appended to the results file, which also counts toward the limit.
 *
 *   deno run --config ../../supabase/functions/deno.json --allow-read run.ts preview
 *   ANTHROPIC_API_KEY=... deno run --config ../../supabase/functions/deno.json \
 *     --allow-read --allow-write --allow-env --allow-net=api.anthropic.com run.ts <results.jsonl> [4:en,9:ja]
 */
import { buildPrompt, createLineDrafter } from '../../supabase/functions/_shared/line-drafter.ts';
import events from './events.json' with { type: 'json' };
import { type CheckEvent, planCalls } from './plan.ts';

const [out, only] = Deno.args;
if (!out) {
  throw new Error('give "preview" or a results file');
}

if (out === 'preview') {
  for (const { event, language } of planCalls(events as CheckEvent[], only, 0)) {
    console.log(`--- event ${event.id} (${language})\n${buildPrompt(event.facts, language)}\n`);
  }
} else {
  const earlier = await Deno.readTextFile(out).catch((error) => {
    if (error instanceof Deno.errors.NotFound) {
      return '';
    }
    throw error;
  });
  const calls = planCalls(events as CheckEvent[], only, earlier.split('\n').filter(Boolean).length);
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not set');
  }
  // No retries, so that one planned call is one request.
  const draft = createLineDrafter({ apiKey, maxRetries: 0 });
  for (const { event, language } of calls) {
    const result = await draft(event.facts, language);
    const record = { id: event.id, trap: event.trap, language, result };
    await Deno.writeTextFile(out, `${JSON.stringify(record)}\n`, { append: true });
    // A bad key or an outage would otherwise use up the call limit on failures.
    if (!result.ok && result.reason === 'unavailable') {
      console.error(`stopped: the API was unavailable (status ${result.status ?? 'none'})`);
      Deno.exit(1);
    }
  }
}
