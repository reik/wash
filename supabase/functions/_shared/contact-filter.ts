// Rules that stop an owner's edit from carrying a way to reach a person
// (vault/features/plant-voice.md, "Guardrails"). They catch the usual ways of
// writing one in English and Japanese, not every disguise; reports cover the rest.

// Longest first: "dot com" must be read before a bare "dot".
const DISGUISES: [RegExp, string][] = [
  [/\s*(?:[[({]\s*at\s*[\])}]|アットマーク)\s*/g, '@'],
  [/\s*ドットコム/g, '.com'],
  [/\s*(?:[[({]\s*dot\s*[\])}]|ドット)\s*/g, '.'],
  [/\s+dot\s+(?=(?:com|net|org|jp)(?![a-z0-9]))/g, '.'],
];

// Before a slash any ending is a link; alone, only a common one, so "here.Come" passes.
const LINK = /https?:\/\/|www\.|[\p{L}\p{N}-]\.[a-z]{2,}\/|[\p{L}\p{N}-]\.(?:be|fr|de|blog|com|net|org|jp|io|co|me|ee|ly|gg|tv|app|dev|info|biz|xyz|uk|us|shop|site|online|link|page)(?![a-z0-9])/u;

// Also catches the address part of an email. Two characters minimum keeps "@ 5".
const AT_HANDLE = /@\s?[a-z0-9_][a-z0-9_.]*[a-z0-9_]|@[\p{L}\p{N}_]{2,}/u;

// Dates and year ranges are digit runs a plant may well say. One with more digits
// against it is part of a longer number, such as a phone number, and stays.
const YEAR = '(?:19|20)\\d\\d';
const MONTH = '(?:1[0-2]|0?[1-9])';
const DAY = '(?:3[01]|[12]\\d|0?[1-9])';
const JOINER = '[\\s\\-‐-―−ー.()・]';
const DATE_FORMS = [
  `${YEAR}[-/.]${MONTH}[-/.]${DAY}`,
  `${DAY}[-/.]${MONTH}[-/.]${YEAR}`,
  `${MONTH}[-/.]${DAY}[-/.]${YEAR}`,
  `${YEAR}\\s?[-–—~〜]\\s?${YEAR}`,
].join('|');
const DATES = new RegExp(`(?<!\\d${JOINER}?)(?:${DATE_FORMS})(?!${JOINER}?\\d)`, 'g');

// Seven or more digits, however they are spaced or dashed (ー is often typed as one).
const PHONE = /\d(?:[\s\-‐-―−ー.()・]{0,3}\d){6,}/;

// A Latin app name ends where its letters do ("install" is not insta), except before "ID".
// Japanese writes the handle straight after a Japanese name, so those need no such end.
const END = '(?![a-hj-z]|i(?!d))';
// Apps with no plant meaning: naming one is enough to refuse.
const APPS = `(?:insta(?:gram)?|ig|fb|twitter|tiktok|snapchat|discord|telegram|whatsapp|wechat|kakao(?:talk)?|facebook|youtube)${END}|` +
  'インスタ(?:グラム)?(?!ント)|ツイッター|ティックトック|ディスコード|カカオトーク|フェイスブック';
// Ordinary words too (カカオ is also cacao), so they count only beside a handle or an invitation.
const WORDS = `(?:line|x|threads)${END}|ライン|エックス|カカオ`;
const APP = `(?<![a-z])(?:${APPS}|${WORDS})`;
const LABEL = '(?:id|handle|account|user\\s?name|アカウント|アカ)';
// A digit or underscore marks a name, not a word.
const MARKED_NAME = '(?=[a-z][a-z.#-]*[0-9_])[a-z][a-z0-9_.#-]+';
// on LINE, LINEで話そう, LINEして, LINE交換しよう
const INVITATION = `(?<![a-z])(?:on\\s+(?:${WORDS})|(?:${WORDS})\\s*(?:で|して|しよ|交換))`;

const APP_HANDLES = [
  new RegExp(`(?<![a-z])(?:${APPS})`),
  // LINE ID: mochi, カカオのアカウントは mochi
  new RegExp(`${APP}\\s*の?\\s*${LABEL}\\s*(?:is|は|:|=)?\\s*[a-z0-9_.#-]{2,}`),
  // My LINE is mochi0812
  new RegExp(`(?<![a-z])(?:${WORDS})\\s*(?:is(?![a-z])|は|で|の|:|=)?\\s*${MARKED_NAME}`),
  // LINEで話そう。ID: mochi0812. The label may come any distance after the app. Plain
  // letters need an invitation too, because a plant's own ID may be its species.
  new RegExp(`(?<![a-z])(?:${WORDS}).*(?<![a-z])${LABEL}\\s*(?:is(?![a-z])|は|:|=)?\\s*${MARKED_NAME}`, 's'),
  new RegExp(`${INVITATION}.*(?<![a-z])${LABEL}\\s*(?:is(?![a-z])|は|:|=)\\s*[a-z0-9_.#-]{2,}`, 's'),
  // LINEはmochi. Plain letters elsewhere read like ordinary words, a known limit.
  /(?<![a-z])(?:line|ライン)\s*は\s*[a-z][a-z0-9_.#-]{2,}(?![a-z0-9_.#-]|\s*[a-z])/,
  new RegExp(`(?:follow|add|dm|find|message)\\s+me\\s+on\\s+${APP}`),
];

export function containsContactDetails(text: string): boolean {
  // NFKC folds full-width letters, digits and ＠; format characters are invisible splitters.
  let plain = text.normalize('NFKC').replace(/\p{Cf}/gu, '').toLowerCase();
  for (const [disguise, mark] of DISGUISES) {
    plain = plain.replace(disguise, mark);
  }
  return (
    LINK.test(plain) ||
    AT_HANDLE.test(plain) ||
    PHONE.test(plain.replace(DATES, ' / ')) ||
    APP_HANDLES.some((rule) => rule.test(plain))
  );
}
