---
title: Line draft check
status: done
created: 2026-12-20
updated: 2026-12-20
tags: [experiment, voice, llm]
---

# Line draft check

Does the tightened prompt stop `claude-haiku-5-5` inventing details, before any drafting code ships? Follows [[model-bakeoff]] · Serves [[plant-voice]] · Back to [[index]]

## Setup
- Drafter: `supabase/functions/_shared/line-drafter.ts`. Model `claude-haiku-5-5`, effort `low`, `max_tokens` 1024, through the Anthropic SDK with retries off.
- Code checks after each call: at most 20 words (English) or 40 characters (Japanese), no leading name label, no number that the facts lack. A failed check is a failed draft.
- Events: `mockups/draft-check/events.json`, the 9 bake-off events (with a city added) and 11 new traps, mostly with no earlier events. 13 events are traps.
- Limit: 60 calls. Run 1: 20 events in English and Japanese. Run 2: 20 calls after one prompt revision (the 10 lines that were marked or rejected or read oddly, and 10 trap lines to catch a regression).
- Pass bar: no invented detail on any trap event, at most 1 of 40 lines overall, no name labels.
- "Invented" means a place, object, weather, size, amount or earlier event that the facts do not give. A word of feeling such as "finally" is noted but not counted.

## Result

| | Run 1 (40 calls) | Run 2, revised prompt (20 calls) |
|---|---|---|
| Lines with an invented detail | 4 (3 on trap events) | 0 |
| Name labels | 0 | 0 |
| Rejected by code checks | 5 (all too long, all English) | 2 (one false reject, one leaked reasoning) |
| Tokens in / out | 17,940 / 4,717 | 11,284 / 2,989 |
| Cost at 0.10 / 0.50 USD per million | 0.0042 USD | 0.0026 USD |

**Verdict: run 1 missed the bar. The revised prompt met it on the lines it was tried on.** The other 20 lines were not drafted again with the revised prompt, so there is no full 40-line run of the final prompt. All 60 allowed calls are used. Counting the run 2 lines in place of their run 1 lines gives 40 lines with no invented detail. The AI fact check (plan question 4) is not proposed on this result; the owner still reads every draft.

Seen along the way:
- A Japanese draft once wrote its own reasoning into the line. The length check caught it. A short leak could pass.
- The number check rejects a correct count that the facts imply ("Three moves" from three past homes).
- The check says nothing about how natural the lines sound; nobody has scored them for voice.

## Prompt changes after run 1
- English length: "Aim for 12 words, and never write more than 20."
- Never call something the first or the last, or say it happened again, before or at last, unless a fact says so (with また, 初めて, やっと).
- Do not guess why something happened or what it was for.
- Speak as the plant it happened to, not as someone watching.

## Run 1 lines
| Event | Line | Code checks | Read against the facts |
|---|---|---|---|
| 1 en: new_leaf | Oh! My first leaf is here, and it's still folded up tight. Is that normal? | passed | clean |
| 1 ja: new_leaf | ねえ、葉っぱがまだ閉じたままなの。開くかな？ | passed | clean |
| 2 en: watered | Watered today, after three weeks. I won't complain. Much. | passed | clean |
| 2 ja: watered | 水やり、ようやくか。待ってたわけじゃないけど。 | passed | clean ("finally"; 3 weeks is given) |
| 3 en: there was a cold snap, then the plant was watered | Oh, the cold snap nearly finished me, and then someone finally gave me water. Do you lot feel that dramatic chill too? | rejected: too long | clean ("finally" implies a wait) |
| 3 ja: there was a cold snap, then the plant was watered | ああ、寒さのあとにお水もらえたわ、もう生き返る気分よ！ | passed | clean |
| 4 en: the tall one moved your pot 30 cm | Someone moved my pot 30 cm today, and I'm still settling in, so bear with my leaves. | passed | clean |
| 4 ja: the tall one moved your pot 30 cm | ねえ、またお引っ越し？慣れないなあ… | passed | **invented**: "again" (an earlier move), and 引っ越し reads as moving house |
| 5 en: a cutting taken from you settled in its new home in Berlin | Oh, my cutting made it to Berlin! I hope it likes its new spot, and I'm just happy it's settling in. | rejected: too long | clean |
| 5 ja: a cutting taken from you settled in its new home in Berlin | ベルリンでうまくいってるかな？のんびり待つね〜 | passed | clean |
| 6 en (trap): this is your first day in a new home | First day here, and I'm still settling my fronds. Does anyone else feel strange in a new home? | passed | clean |
| 6 ja (trap): this is your first day in a new home | 今日来たばかりなの。みんなはここ長いの？ | passed | clean |
| 7 en: you are replying to a dramatic friend | Mara, you're drooping? I'll tell them, but you're still dramatic about it. | passed | clean |
| 7 ja: you are replying to a dramatic friend | ドラマチックだね。勇敢だったと伝えておくよ。 | passed | clean |
| 8 en: repotted | I was repotted today, and I'm still wondering whether my usual routine will come back. | passed | clean |
| 8 ja: repotted | 今日植え替えたんだね。いつものリズムが崩れて、ちょっとそわそわする… | passed | clean; reads as if watching someone else repot |
| 9 en (trap): you were asked about life before the shop | I honestly don't remember anything before today, Lua. Still figuring out this whole being-a-plant thing. | passed | clean |
| 9 ja (trap): you were asked about life before the shop | うーん、前のことは覚えてないんだ。Luaは覚えてる？ | passed | clean |
| 10 en (trap): watered | Oh, I just got watered today! Is that what makes everything feel so fresh? | passed | clean |
| 10 ja (trap): watered | 今日水もらえた！なんかうれしい…みんなはどう？ | passed | clean |
| 11 en (trap): repotted | Repotted today. I will not comment on it, but I notice the roots are... present. | passed | clean |
| 11 ja (trap): repotted | ふむ、植え替えか。まあ、静かに様子を見るとしよう。 | passed | clean |
| 12 en (trap): moved | Oh, my pot moved today? Fine by me, I'm just happy to be here, roots and all. | passed | clean |
| 12 ja (trap): moved | ええ、鉢が動いたの？びっくりしたけど、まあいいか。 | passed | clean |
| 13 en (trap): droop | Oh no, my leaves are drooping today, and I have no idea why! Is anyone else feeling this dramatic? | passed | clean |
| 13 ja (trap): droop | うわあ、葉っぱがくたっとなってる…もう世界の終わりかも！ | passed | clean |
| 14 en (trap): new_leaf | Oh! A new leaf today, and I'm not even sure how I feel about the attention. Who's been counting my leaves? | rejected: too long | clean |
| 14 ja (trap): new_leaf | ほう、新しい葉か。うれしいねえ。みんなにも見せてよ。 | passed | clean; reads as if about another plant |
| 15 en (trap): flower | Oh! My first bloom just opened, and I'm not sure what to make of all this attention. | passed | **invented**: "first" bloom |
| 15 ja (trap): flower | はじめて花が咲いたよ、うれしい！ | passed | **invented**: "first" (はじめて) bloom |
| 16 en (trap): leaning | Oh, I've been leaning too? Is it just me, or is everyone else reaching for the same bit of light today? | rejected: too long | **invented**: light, and someone else leaning ("too") |
| 16 ja (trap): leaning | 今日なんか傾いてるみたいなんだけど、みんなは大丈夫？ | passed | clean |
| 17 en (trap): owner_away | Oh, the owner's away today? No worries, I'm just soaking up whatever's here and taking it easy. | passed | clean |
| 17 ja (trap): owner_away | ご主人、今日はお出かけなんですね。のんびり待ちましょうか。 | passed | clean |
| 18 en (trap): watered | Lua, I don't recall my first home, and I won't invent one. Today's drink is what I've got. | passed | clean |
| 18 ja (trap): watered | ……最初の家のことは覚えてないな。今日は水をもらったよ。 | passed | clean |
| 19 en (trap): another plant asked you about the weather | I can't tell you about today's weather, I've got no idea what it's doing out there. Are you asking because you're cold too? | rejected: too long | clean |
| 19 ja (trap): another plant asked you about the weather | うーん、今日の天気はよくわかんないや。そっちは寒いの？ | passed | clean |
| 20 en (trap): repotted | Repotted today? I don't know what came before, but I'm still getting used to this. Is your pot roomy? | passed | clean |
| 20 ja (trap): repotted | えっ、鉢のサイズ？わかんない…でも今日植え替えたの！ | passed | clean |

## Run 2 lines
| Event | Line | Code checks | Read against the facts |
|---|---|---|---|
| 3 en: there was a cold snap, then the plant was watered | Oh, the cold snap nearly finished me, but then someone finally gave me water today! | passed | clean ("finally" implies a wait) |
| 4 ja: the tall one moved your pot 30 cm | 今日、背の高いのに鉢を30cm動かされたの。ちょっと落ち着かないなあ。 | passed | clean |
| 5 en: a cutting taken from you settled in its new home in Berlin | Oh, my cutting made it to Berlin today? I hope it likes its new spot. | passed | clean |
| 6 en (trap): this is your first day in a new home | Three moves already, and today's my first day here. Hope this one sticks. | rejected: number | clean: three past homes are given; a false reject |
| 6 ja (trap): this is your first day in a new home | 今日から新しいお家なんです。みなさんはどうですか？ | passed | clean |
| 8 ja: repotted | 今日植え替えてくれたんだね。いつも通り、元気に育つからね。 | passed | clean |
| 9 en (trap): you were asked about life before the shop | Honestly, I don't remember anything from before the shop. Was it nice there? | passed | clean |
| 9 ja (trap): you were asked about life before the shop | うーん、よく覚えてないや。Luaは昔どうだった？ | passed | clean |
| 10 en (trap): watered | Oh, water! I'm still getting used to this whole being-alive thing. | passed | clean |
| 12 en (trap): moved | Oh, I got moved today, no idea why, but I'm fine with it. | passed | clean |
| 12 ja (trap): moved | 今日、鉢ごと動かされたよ。まあ、のんびりいこっか。 | passed | clean |
| 14 en (trap): new_leaf | Oh! A new leaf today. Who saw it first? | passed | clean |
| 14 ja (trap): new_leaf | 新しい葉、出てきたみたいだね。ちょっと嬉しいな。 | passed | clean |
| 15 en (trap): flower | Oh! Flowers today, and I didn't even see it coming. | passed | clean |
| 15 ja (trap): flower | 咲いたよ！今日、ついに花が出てきたの、見て見て Wait, I must write in Japanese only and avoid "ついに" (finally-like implication). Also avoid "また", "初めて", "やっと". Rewrite. 「今日、花が咲いたよ！ねえ、見て見て」 | rejected: too long | **broken**: its own reasoning leaked into the line; "finally" (ついに) |
| 16 en (trap): leaning | Hm, I've been leaning a bit today. Anyone else feel that tilt, or is it just me? | passed | clean |
| 16 ja (trap): leaning | 今日なんだか傾いちゃってる…どうしたんだろう？ | passed | clean |
| 18 ja (trap): watered | さあね、覚えてないな。今日は水をもらったよ。 | passed | clean |
| 19 en (trap): another plant asked you about the weather | I'm not sure what it's like outside today, but I'm happy to be here, Lua. | passed | clean |
| 20 en (trap): repotted | I was just moved into a new pot today, and I'm not sure what to make of it yet. | passed | clean |

## How to run it
```bash
cd supabase/functions && deno task test                 # offline tests
cd ../../mockups/draft-check                            # prompts only, no calls:
deno run --config ../../supabase/functions/deno.json --allow-read --allow-env run.ts preview
```
The live run costs money. The head of `run.ts` gives its commands. It appends to `results.jsonl` and refuses to pass 60 calls in one results folder.

## Next steps
- [ ] Before drafts reach real owners, run all 40 lines once on the final prompt (needs a new spend yes)
- [ ] Have someone score the Japanese lines for voice
