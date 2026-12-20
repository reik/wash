import { assertEquals, assertRejects } from '@std/assert';

import { createClaudeClassifier } from './claude-classifier.ts';

function anthropicResponse(text: string, status = 200): Response {
  return new Response(JSON.stringify({ content: [{ type: 'text', text }] }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

Deno.test('should_send_haiku_model_and_api_key_when_classifying', async () => {
  let sentHeaders: Headers | undefined;
  let sentBody: { model?: string } | undefined;
  const fetchImpl = (_url: string | URL | Request, init?: RequestInit) => {
    sentHeaders = new Headers(init?.headers);
    sentBody = JSON.parse(String(init?.body));
    return Promise.resolve(anthropicResponse('safe'));
  };
  const classify = createClaudeClassifier({ apiKey: 'test-key', fetchImpl });

  await classify('a sunny windowsill');

  assertEquals(sentHeaders?.get('x-api-key'), 'test-key');
  assertEquals(sentBody?.model, 'claude-haiku-5-5');
});

Deno.test('should_return_safe_label_when_model_answers_safe', async () => {
  const classify = createClaudeClassifier({
    apiKey: 'test-key',
    fetchImpl: () => Promise.resolve(anthropicResponse(' Safe \n')),
  });

  assertEquals(await classify('a sunny windowsill'), 'safe');
});

Deno.test('should_throw_when_api_responds_with_error_status', async () => {
  const classify = createClaudeClassifier({
    apiKey: 'test-key',
    fetchImpl: () => Promise.resolve(anthropicResponse('overloaded', 529)),
  });

  await assertRejects(() => classify('a sunny windowsill'));
});

// Intent: the check must be able to answer. Haiku 5.5 thinks by default, and
// thinking counts against max_tokens, so a small limit can leave no text.
Deno.test('should_turn_thinking_off_so_the_small_token_limit_holds_the_answer', async () => {
  let sentBody: { thinking?: { type: string } } | undefined;
  const classify = createClaudeClassifier({
    apiKey: 'test-key',
    fetchImpl: (_url, init) => {
      sentBody = JSON.parse(String(init?.body));
      return Promise.resolve(anthropicResponse('safe'));
    },
  });

  await classify('a sunny windowsill');

  assertEquals(sentBody?.thinking, { type: 'disabled' });
});
