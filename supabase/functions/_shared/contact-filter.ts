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

const LINK = /https?:\/\/|www\.|[\p{L}\p{N}-]\.(?:com|net|org|jp|io|co|me|ee|ly|gg|tv|app|dev|info|biz|xyz|uk|us|shop|site|online|link|page)(?![a-z0-9])/u;

// Also catches the address part of an email. Two characters minimum keeps "@ 5".
const AT_HANDLE = /@\s?[a-z0-9_][a-z0-9_.]*[a-z0-9_]|@[\p{L}\p{N}_]{2,}/u;

// Dates and year ranges are digit runs a plant may well say.
const DATES = /(?:19|20)\d\d[-/.](?:1[0-2]|0?[1-9])[-/.](?:3[01]|[12]\d|0?[1-9])|(?:19|20)\d\d\s?[-–—~〜]\s?(?:19|20)\d\d/g;

// Seven or more digits, however they are spaced or dashed (ー is often typed as one).
const PHONE = /\d(?:[\s\-‐-―−ー.()・]{0,3}\d){6,}/;

const APPS = 'insta(?:gram)?|インスタ(?:グラム)?|twitter|ツイッター|tiktok|ティックトック|snapchat|discord|ディスコード|' +
  'telegram|whatsapp|wechat|kakao(?:talk)?|カカオ(?:トーク)?|facebook|フェイスブック|threads|youtube';
// "line" and "x" are ordinary words, so they count only beside "ID", "account" or "follow me on".
const SHORT_APPS = 'line|ライン|ig|fb|x|エックス';
const APP = `(?<![a-z])(?:${APPS}|${SHORT_APPS})`;
const NAME = '[a-z0-9_.#-]{2,}';

const APP_HANDLES = [
  // LINE ID: mochi, インスタのアカウントは mochi
  new RegExp(`${APP}\\s*の?\\s*(?:id|handle|account|user\\s?name|アカウント|アカ)\\s*(?:is|は|:|=)?\\s*${NAME}`),
  // insta: mochi
  new RegExp(`(?<![a-z])(?:${APPS}|ig|fb)\\s*[:=]\\s*${NAME}`),
  // my discord is mochi#12, インスタでmochi_leaf
  new RegExp(`(?<![a-z])(?:${APPS})\\s*(?:is|は|で|の)?\\s*[a-z0-9.]*[_#0-9][a-z0-9_.#]+`),
  new RegExp(`(?:follow|add|dm|find|message)\\s+me\\s+on\\s+${APP}(?![a-z])`),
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
