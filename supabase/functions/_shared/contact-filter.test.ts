// Intent (vault/features/plant-voice.md, "Guardrails"): an owner's
// edit cannot carry links, emails, phone numbers or social handles, written the
// English way or the Japanese way, so it is not a person-to-person channel.
import { assertEquals } from '@std/assert';

import { containsContactDetails } from './contact-filter.ts';

const REFUSED: Record<string, string[]> = {
  a_link: [
    'Come see me at https://example.com/mochi',
    'www.example.org has my photos',
    'Find me on mochi-garden.jp',
    'mochi dot com, go on',
    'ｅｘａｍｐｌｅ．ｃｏｍを見てね',
    '詳しくはexample.comへ',
    'モチドットコムじゃなくてmochiドットコム',
    'linktr.ee/mochi',
    'youtu.be/abc123',
    'mochi.fr',
    'mochi.blog/garden',
    'mochi.garden/leaf',
  ],
  an_email_address: [
    'Write to mochi@example.com',
    'mochi (at) example (dot) com',
    'ｍｏｃｈｉ＠ｅｘａｍｐｌｅ．ｃｏｍ',
    'mochiアットマークgmail',
  ],
  a_phone_number: [
    'Call 090-1234-5678',
    'Ring me: +81 90 1234 5678',
    'text (415) 555-0123',
    '555-0123 is my pot line',
    '電話は０９０ー１２３４ー５６７８だよ',
    '09012345678にかけて',
    '090-1980-2015',
    '090 1980-2015',
  ],
  a_social_handle: [
    'I am @mochi_leaf over there',
    '＠ｍｏｃｈｉをフォローしてね',
    'insta: mochi.leaf',
    'Follow me on Instagram mochileaf',
    'my discord is mochi#1234',
    'LINE ID: mochi0812',
    'ラインのIDはmochi0812だよ',
    'インスタのアカウントは mochileaf',
    'インスタでmochi_leafを探して',
    'My insta is mochileaf',
    'インスタはmochileaf',
    'LINE: mochi0812',
    'LINEはmochi0812',
    'インスタmochi_leaf',
    'My LINE is mochi0812',
    'LINE: mochi0812 add me',
    'LINEID:mochileaf',
  ],
  // Intent: the same guardrail ("Answering a draft" in that note), for an edit that
  // invites someone on LINE and gives the ID in a later clause.
  a_line_invitation_with_the_id_in_a_later_clause: [
    'LINEで話そう。ID: mochi0812',
    'ラインで話そうよ！IDはmochi0812だよ',
    'ＬＩＮＥで話そう。ＩＤ：ｍｏｃｈｉ０８１２',
    'LINEで話そう\nID: mochileaf',
    'LINE交換しよう、IDはmochileaf',
    'LINEしてね。わたしのアカウントはmochileaf',
    'LINEやってるよ。ID mochi_leaf',
    "Let's talk on LINE! My ID is mochileaf",
    'I have LINE, come say hi. ID: mochi0812',
  ],
};

for (const [kind, texts] of Object.entries(REFUSED)) {
  Deno.test(`should_refuse_text_when_it_carries_${kind}`, () => {
    assertEquals(texts.filter((text) => !containsContactDetails(text)), []);
  });
}

// Plant lines from vault/experiments/tone-samples.md and the approved mock, plus
// wording that sits close to the rules above.
const ALLOWED = [
  'Oh, water. I wasn\'t worried. …Okay, a little.',
  'Thirty-seven today. Anyway.',
  '2019–2023 I lived by an east window.',
  'Since 2026-12-18 I have 3 new leaves. 10,000 more to go.',
  '-6°C outside. I live on a radiator now.',
  'Nobody watered me all week lol. Grew anyway. We move.',
  'One line: I am thirsty.',
  'One line: Thirsty.',
  'Xmas2026 and I am still green.',
  'I like the light here.Come look.',
  'Meet me in the sun @ 5.',
  '死ぬかと思った、みんな見てたでしょ？——あ、お水。……わざとだけど？',
  'ラインが入った葉っぱ、見て。',
  '葉っぱ、閉じまーす。おやすみ。',
  'The repot was on 18.12.2026, I remember.',
  'New pot since 12-18-2026.',
  'カカオは30cm',
  'このラインは3cmだよ',
  'インスタントの肥料はいらないよ。',
  'Thin threads of root, everywhere.',
  'One line on my leaf. My plant ID is Monstera.',
  '葉っぱのラインがきれい。IDはモンステラ。',
  'このラインで切ってね。IDカードはいらないよ。',
  'I lean on line two of the shelf. id love some water.',
  'LINEで話そうって言われた。水は3日前。',
];

Deno.test('should_allow_text_when_it_is_an_ordinary_plant_line', () => {
  assertEquals(ALLOWED.filter(containsContactDetails), []);
});
