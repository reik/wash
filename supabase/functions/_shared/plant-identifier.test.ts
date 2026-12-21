import { assertEquals } from '@std/assert';

import { createClaudePlantIdentifier, IDENTIFICATION_MODEL, parseIdentity } from './plant-identifier.ts';

const VALID = {
  common_name: 'Golden pothos',
  scientific_name: 'Epipremnum aureum',
  family: 'Araceae',
  order: 'Alismatales',
  class: 'Liliopsida',
  category: 'foliage',
  confidence: 0.92,
};

Deno.test('should_return_identity_when_model_is_confident', () => {
  const identity = parseIdentity(JSON.stringify(VALID));

  assertEquals(identity?.scientificName, 'Epipremnum aureum');
});

Deno.test('should_return_null_when_confidence_is_below_threshold', () => {
  assertEquals(parseIdentity(JSON.stringify({ ...VALID, confidence: 0.3 })), null);
});

Deno.test('should_return_null_when_answer_is_not_json', () => {
  assertEquals(parseIdentity('I think it might be a pothos'), null);
});

Deno.test('should_return_null_when_category_is_unknown', () => {
  assertEquals(parseIdentity(JSON.stringify({ ...VALID, category: 'mushroom' })), null);
});

Deno.test('should_accept_answer_wrapped_in_code_fence', () => {
  const fenced = '```json\n' + JSON.stringify(VALID) + '\n```';

  assertEquals(parseIdentity(fenced)?.commonName, 'Golden pothos');
});

Deno.test('should_send_opus_model_and_image_when_identifying', async () => {
  let sentBody: { model?: string; messages?: { content?: { type: string }[] }[] } | undefined;
  const identify = createClaudePlantIdentifier({
    apiKey: 'test-key',
    fetchImpl: (_url, init) => {
      sentBody = JSON.parse(String(init?.body));
      return Promise.resolve(new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(VALID) }] })));
    },
  });

  await identify({ mediaType: 'image/jpeg', data: 'AAAA' });

  assertEquals(sentBody?.model, IDENTIFICATION_MODEL);
  assertEquals(sentBody?.messages?.[0]?.content?.some((part) => part.type === 'image'), true);
});

Deno.test('should_return_null_instead_of_throwing_when_api_fails', async () => {
  const identify = createClaudePlantIdentifier({
    apiKey: 'test-key',
    fetchImpl: () => Promise.resolve(new Response('overloaded', { status: 529 })),
  });

  assertEquals(await identify({ mediaType: 'image/jpeg', data: 'AAAA' }), null);
});

// Real replies from claude-opus-5-5 to the same cactus photo. At max_tokens 300 the reply
// spent 273 tokens thinking and stopped inside the JSON; with room it took 354 tokens.
const CACTUS_REPLY_TOKENS = 354;
const CACTUS_CUT_OFF = {
  stop_reason: 'max_tokens',
  content: [
    { type: 'thinking', thinking: '' },
    { type: 'text', text: '```json\n{"common_name": "Spiny Pincushion Cactus", "scient' },
  ],
  usage: { input_tokens: 1729, output_tokens: 300, output_tokens_details: { thinking_tokens: 273 } },
};
const CACTUS_ANSWERED = {
  stop_reason: 'end_turn',
  content: [
    { type: 'thinking', thinking: '' },
    {
      type: 'text',
      text: '{"common_name": "Rainbow Pincushion Cactus", "scientific_name": "Mammillaria rhodantha", "family": "Cactaceae", "order": "Caryophyllales", "class": "Magnoliopsida", "category": "cactus", "confidence": 0.6}',
    },
  ],
  usage: { input_tokens: 1729, output_tokens: CACTUS_REPLY_TOKENS, output_tokens_details: { thinking_tokens: 256 } },
};

// Intent: a clear plant photo always gets a suggestion. Opus 5.5's thinking counts against
// max_tokens, so a limit sized to the JSON alone ends the reply before the answer.
Deno.test('should_suggest_a_species_when_the_model_thinks_before_answering', async () => {
  const identify = createClaudePlantIdentifier({
    apiKey: 'test-key',
    fetchImpl: (_url, init) => {
      const { max_tokens } = JSON.parse(String(init?.body));
      const reply = max_tokens < CACTUS_REPLY_TOKENS ? CACTUS_CUT_OFF : CACTUS_ANSWERED;
      return Promise.resolve(new Response(JSON.stringify(reply)));
    },
  });

  const identity = await identify({ mediaType: 'image/jpeg', data: 'AAAA' });

  assertEquals(identity?.scientificName, 'Mammillaria rhodantha');
});
