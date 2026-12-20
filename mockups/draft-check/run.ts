/**
 * Live check of the line drafter (vault/experiments/line-draft-check.md).
 * Each call is appended to results.jsonl in the given folder, which also counts toward the limit.
 *
 *   deno run --config ../../supabase/functions/deno.json --allow-read --allow-env run.ts preview
 *
 * For the live run, bundle first. A runner that starts a private copy of the script
 * (as a secrets broker does) would otherwise break its relative imports.
 *
 *   deno bundle --config ../../supabase/functions/deno.json -o <folder>/check.js run.ts
 *   ANTHROPIC_API_KEY=... deno run --no-config --allow-read --allow-write --allow-env \
 *     --allow-net=api.anthropic.com <folder>/check.js <folder> [4:en,9:ja]
 */
import { buildPrompt, createLineDrafter } from '../../supabase/functions/_shared/line-drafter.ts';
import events from './events.json' with { type: 'json' };
import { type CheckEvent, planCalls } from './plan.ts';

const [folder, only] = Deno.args;
if (!folder) {
  throw new Error('give "preview" or a results folder');
}

if (folder === 'preview') {
  for (const { event, language } of planCalls(events as CheckEvent[], only, 0)) {
    console.log(`--- event ${event.id} (${language})\n${buildPrompt(event.facts, language)}\n`);
  }
} else {
  // A folder, not a file: a broker may copy a file argument and the results would land in the copy.
  const out = `${folder}/results.jsonl`;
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
