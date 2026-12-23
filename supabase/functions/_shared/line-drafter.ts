import Anthropic from '@anthropic-ai/sdk';

export const DRAFTING_MODEL = 'claude-haiku-5-5';

// Haiku 5.5 thinks before it answers and thinking counts against this limit, so a
// limit sized to the line alone can leave no text at all.
const MAX_TOKENS = 1024;
const MAX_ENGLISH_WORDS = 20;
const MAX_JAPANESE_CHARACTERS = 40;
const RECENT_DAYS = 30;
const RECENT_EVENTS = 5;

const EVENT_TEXT = {
  watered: 'the plant was watered',
  repotted: 'the plant was repotted',
  moved: "the plant's pot was moved",
  new_leaf: 'a new leaf appeared',
  flower: 'the plant flowered',
  droop: "the plant's leaves drooped",
  leaning: 'the plant was seen leaning',
  owner_away: 'the owner is away',
} as const;

export type OwnerLogType = keyof typeof EVENT_TEXT;

/** A logged event, or a short description for a moment that is not a care log. */
export type DraftEvent = { daysAgo: number } & ({ type: OwnerLogType } | { description: string });

/** Everything the drafter may tell the model. There is deliberately no field for who the owner is. */
export interface LineFacts {
  plantName: string;
  species: string | null;
  stage: 'newborn' | 'growing' | 'elder';
  temperament: 'expressive' | 'stoic' | 'habitual' | 'easygoing' | 'dramatic' | null;
  city: string;
  event: DraftEvent;
  recentEvents: DraftEvent[];
  knownFacts?: string[];
  recentChat?: string[];
}

export type Language = 'en' | 'ja';

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export type CheckFailure = 'empty' | 'not_a_line' | 'too_long' | 'name_label' | 'unlisted_number';

export type DraftResult =
  | { ok: true; line: string; usage: Usage }
  | { ok: false; reason: CheckFailure | 'refused' | 'truncated'; line: string; usage: Usage }
  | { ok: false; reason: 'unavailable'; status?: number };

function eventText(event: DraftEvent): string {
  const what = 'type' in event ? EVENT_TEXT[event.type] : event.description;
  const when = event.daysAgo === 0 ? 'today' : event.daysAgo === 1 ? '1 day ago' : `${event.daysAgo} days ago`;
  return `${what} (${when})`;
}

function list(items: string[]): string {
  return items.length === 0 ? ' none recorded' : items.map((item) => `\n- ${item}`).join('');
}

// Fields are read one by one so that a wider database row cannot leak into the prompt.
function factsBlock(facts: LineFacts): string {
  const recent = facts.recentEvents
    .filter((event) => event.daysAgo <= RECENT_DAYS)
    .toSorted((a, b) => a.daysAgo - b.daysAgo)
    .slice(0, RECENT_EVENTS);
  return [
    `Your name: ${facts.plantName}`,
    `Species: ${facts.species ?? 'not known'}`,
    `Stage: ${facts.stage}`,
    `Temperament: ${facts.temperament ?? 'not set'}`,
    `City: ${facts.city}`,
    `What just happened: ${eventText(facts.event)}`,
    `Earlier events:${list(recent.map(eventText))}`,
    `Other facts:${list(facts.knownFacts ?? [])}`,
    `Recent chat:${list(facts.recentChat ?? [])}`,
  ].join('\n');
}

export function buildPrompt(facts: LineFacts, language: Language): string {
  const length = language === 'en'
    ? `In English. Aim for 12 words, and never write more than ${MAX_ENGLISH_WORDS}.`
    : `At most ${MAX_JAPANESE_CHARACTERS} characters counting punctuation, in natural spoken Japanese.`;
  return [
    'You write one short line that a houseplant says in a group chat with other plants.',
    '',
    'The facts at the end are everything that is known. You remember nothing else.',
    '',
    'Rules:',
    '- State nothing the facts do not say. Name no place, object, weather, size, amount or earlier event that is not in them. That includes scenery such as a window, sunlight, a shelf or soil, and words such as "again", "finally" or "bigger" that imply something not given.',
    '- Never call something the first or the last, and never say it happened again, before or at last, unless a fact says so. In Japanese this covers また, 初めて and やっと.',
    '- Say nothing about how many or how much unless a fact says so. That includes "all", "every", "both", "none", "a lot" and, in Japanese, 全部, 全て, すべて and 全然.',
    '- Do not guess why something happened or what it was for. Leaning, for example, says nothing about light.',
    '- You are the plant and it happened to you: speak as yourself, not as someone watching.',
    '- You may say how you feel, react, or ask a question.',
    '- If the facts say nothing about some part of the past, it is unknown to you: say you do not know, or leave it alone. Never fill it in.',
    '- Do not start with your name or any label, and use no quotation marks around the line.',
    '- Mention no owner name, address or other personal detail.',
    `- ${length}`,
    '- Sound like someone talking: asides, questions, interruptions. Not a caption or a fortune cookie.',
    '- Stay in your stage and, when one is set, your temperament.',
    '- Be kind. Mock no plant or person.',
    'Your whole reply is the line itself. Write no notes, drafts, second attempts or comments about these rules, even if your first idea is too long or breaks a rule: just write a shorter, simpler line.',
    '',
    factsBlock(facts),
  ].join('\n');
}

const NUMBER_WORDS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80,
  ninety: 90, hundred: 100, thousand: 1000,
};
const KANJI_DIGITS = '一二三四五六七八九';
// A kanji numeral counts only before a counter: 十分 and 一緒 are ordinary words.
const KANJI_AMOUNT = /([一二三四五六七八九十]+)(?=週間|日|回|年|か月|ヶ月|センチ|枚|度|個|本|鉢)/g;

function kanjiValue(numeral: string): number {
  const [tens, ones] = numeral.includes('十') ? numeral.split('十') : ['', numeral];
  const digit = (character: string) => KANJI_DIGITS.indexOf(character) + 1;
  return (numeral.includes('十') ? (digit(tens) || 1) * 10 : 0) + (ones ? digit(ones) : 0);
}

// "One" is left out: in a line it is nearly always a figure of speech.
function numbersIn(text: string): number[] {
  const plain = text.normalize('NFKC').toLowerCase();
  return [
    ...(plain.match(/\d+/g) ?? []).map(Number),
    ...(plain.match(/[a-z]+/g) ?? []).flatMap((word) => Object.hasOwn(NUMBER_WORDS, word) ? [NUMBER_WORDS[word]] : []),
    ...[...plain.matchAll(KANJI_AMOUNT)].map((match) => kanjiValue(match[1])),
  ];
}

// A colon alone is ordinary speech, so only a known name or a "Name (something)" shape counts.
function hasNameLabel(line: string, facts: LineFacts): boolean {
  const plain = line.normalize('NFKC').toLowerCase();
  const speakers = (facts.recentChat ?? []).map((said) => said.split(/[(:（：]/)[0]);
  const names = [facts.plantName, facts.species ?? '', ...speakers]
    .map((name) => name.normalize('NFKC').trim().toLowerCase())
    .filter((name) => name !== '');
  return /^[^.!?。、]{1,30}\([^)]*\)\s*:/.test(plain) ||
    names.some((name) => plain.startsWith(name) && /^\s*:/.test(plain.slice(name.length)));
}

function checkLine(line: string, language: Language, facts: LineFacts): CheckFailure | null {
  if (line === '') {
    return 'empty';
  }
  const tooLong = language === 'en'
    ? line.split(/\s+/).length > MAX_ENGLISH_WORDS
    : [...line].length > MAX_JAPANESE_CHARACTERS;
  if (tooLong) {
    return 'too_long';
  }
  if (hasNameLabel(line, facts)) {
    return 'name_label';
  }
  const given = new Set(numbersIn(factsBlock(facts)));
  return numbersIn(line).some((value) => !given.has(value)) ? 'unlisted_number' : null;
}

function cleanLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim().replace(/^["“「『](.*)["”」』]$/, '$1').trim();
}

interface LineDrafterOptions {
  apiKey: string;
  fetch?: typeof fetch;
  maxRetries?: number;
}

export function createLineDrafter(options: LineDrafterOptions) {
  const client = new Anthropic(options);

  return async (facts: LineFacts, language: Language): Promise<DraftResult> => {
    let response: Anthropic.Message;
    try {
      response = await client.messages.create({
        model: DRAFTING_MODEL,
        max_tokens: MAX_TOKENS,
        output_config: { effort: 'low' },
        messages: [{ role: 'user', content: buildPrompt(facts, language) }],
      });
    } catch (error) {
      if (error instanceof Anthropic.APIError) {
        return { ok: false, reason: 'unavailable', status: error.status };
      }
      throw error;
    }

    const usage = { inputTokens: response.usage.input_tokens, outputTokens: response.usage.output_tokens };
    const texts = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : []));
    const line = cleanLine(texts.join(''));
    if (response.stop_reason !== 'end_turn') {
      return { ok: false, reason: response.stop_reason === 'refusal' ? 'refused' : 'truncated', line, usage };
    }
    // A line is one sentence run; a reply with line breaks or several text blocks is notes or drafts around it.
    const failure = texts.length > 1 || /\S\s*\n\s*\S/.test(texts.join('')) ? 'not_a_line' as const : checkLine(line, language, facts);
    return failure ? { ok: false, reason: failure, line, usage } : { ok: true, line, usage };
  };
}
