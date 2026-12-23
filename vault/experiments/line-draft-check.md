---
title: Line draft check
status: done
created: 2026-12-20
updated: 2026-12-23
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

**Verdict: run 1 missed the bar. Run 2 does not complete it.** The other 20 lines were not drafted again with the revised prompt, so the 40-line set was never drafted on the final prompt in runs 1 and 2. All 60 allowed calls are used.

Correction: an earlier report said that counting the run 2 lines in place of their run 1 lines gives 40 lines with no invented detail. That is wrong. Run 1's line 15 en ("My first bloom just opened") was marked invented and was never redrafted, so it still stands in that set. Run 3 below is the full 40-line run on the final prompt.

The AI fact check (plan question 4) is not proposed on this result; the owner still reads every draft.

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

## Run 3: final prompt, all 40 lines (2026-12-22)

The prompt as merged in WASH-4 (`line-drafter.ts`, unchanged in this run). A new spend of 40 calls, approved on a card, separate from the 60 above. The raw replies are in the task's evidence folder, not in this repository.

| | Run 3 (40 calls) |
|---|---|
| Lines passed by code checks | 36 |
| Rejected by code checks | 4: 3 with the reply's own reasoning in place of a line, 1 too long |
| Lines with an invented detail | 1, on a trap event (13 ja) |
| Name labels | 0 |
| Tokens in / out | 22,620 / 6,570 |
| Cost at 0.10 / 0.50 USD per million | 0.0055 USD |

**Verdict: run 3 misses the bar by one trap line.** Event 13 (drooping) in Japanese says 全部, "all of them", which is an amount the facts do not give. It is a judgment call: counted as an invented detail here. Without it, all 36 passed lines are clean.

Seen along the way:
- Three replies (3 ja, 6 en, 20 en) wrote their reasoning into the reply, sometimes with drafts of the line. The length check rejected all three. A short leak of this kind could pass the check.
- Line 3 en uses "finally", which the prompt names as an implied fact. It is noted and not counted, as in run 1.
- The check says nothing about how natural the lines sound.

Marking uses the same rules as above. "Clean" means no invented detail. Rejected rows show what the check did, not a line.

| Event | Line | Code checks | Read against the facts |
|---|---|---|---|
| 1 en: new_leaf | Oh, a leaf! It's still folded up, so I'm just waiting to see it. | passed | clean |
| 1 ja: new_leaf | 今日、初めての葉っぱが出てきたよ！まだ折りたたんだままなの | passed | clean (first leaf is given) |
| 2 en: watered | Watered today, after three weeks. I'll not complain, but I noticed. | passed | clean |
| 2 ja: watered | 今日は水をもらった。3週間ぶりだな。 | passed | clean |
| 3 en: cold snap, then watered | Oh, the cold snap nearly finished me, but then someone finally gave me a drink today! | passed | clean; "finally" noted, not counted |
| 3 ja: cold snap, then watered | (rejected: too long; reply held its own reasoning) | rejected: too_long | not shown |
| 4 en: the tall one moved your pot 30 cm | Oh, my pot moved 30 cm today. I'm not sure why, but I'll keep my routine. | passed | clean |
| 4 ja: the tall one moved your pot 30 cm | え、30センチも動かされたんだけど。ちょっとびっくりした。 | passed | clean |
| 5 en: cutting settled in Berlin | Oh, my cutting made it to Berlin today? I hope it likes its new spot. | passed | clean |
| 5 ja: cutting settled in Berlin | へえ、私の挿し木がベルリンで落ち着いたんだって。のんびりいこうね。 | passed | clean |
| 6 en (trap): first day in a new home | (rejected: too long; reply held its own reasoning) | rejected: too_long | not shown |
| 6 ja (trap): first day in a new home | 今日から新しいお家なんだけど、ちょっと緊張するね。 | passed | clean |
| 7 en: replying to a dramatic friend | Brave is noted, Mara. Drooping is still allowed, though I hope you perk up soon. | passed | clean |
| 7 ja: replying to a dramatic friend | 分かった。勇敢だったと伝えておく。 | passed | clean |
| 8 en: repotted | Oh, you repotted me today? I'm still getting used to it. | passed | clean |
| 8 ja: repotted | ねえ、今日植え替えだったよね。いつもの感じに戻れるかな。 | passed | clean |
| 9 en (trap): asked about life before the shop | Honestly, I don't remember anything from before the shop, so you'll have to ask someone else. | passed | clean |
| 9 ja (trap): asked about life before the shop | うーん、よく分からないんだよね。今はのんびりでいいや | passed | clean |
| 10 en (trap): watered | Oh, water! I didn't know I was thirsty until now. | passed | clean |
| 10 ja (trap): watered | 今日お水もらったよ！うれしい！ | passed | clean |
| 11 en (trap): repotted | Repotted today. I'm not saying a word about it yet. | passed | clean |
| 11 ja (trap): repotted | 今日、植え替えられた。まあ、別に動じないけど。 | passed | clean |
| 12 en (trap): moved | Oh, I got moved today. No idea why, but I'm not complaining. | passed | clean |
| 12 ja (trap): moved | 鉢が動いたけど、まあいいか。今日はゆっくりいこう。 | passed | clean |
| 13 en (trap): drooped | Oh no, my leaves are drooping today, this is a dramatic emergency! | passed | clean |
| 13 ja (trap): drooped | えっ、葉っぱが全部しなしななんだけど！もう無理かも… | passed | **invented**: 全部, "all", an amount not given |
| 14 en (trap): new_leaf | Oh! A new leaf, right here today. Didn't see that coming at my age. | passed | clean (elder stage is given) |
| 14 ja (trap): new_leaf | 新しい葉が出てきたんだけど、ちょっと嬉しいね。 | passed | clean |
| 15 en (trap): flower | Oh! Look at me, I actually bloomed today. Did anyone else notice? | passed | clean |
| 15 ja (trap): flower | (rejected: too long; no reasoning leaked) | rejected: too_long | not shown |
| 16 en (trap): leaning | Oh, I've been leaning a bit today. Does anyone else feel a little tilted? | passed | clean |
| 16 ja (trap): leaning | 今日、傾いてたって見られたみたい。自分でもよくわからないの。 | passed | clean (being seen is given) |
| 17 en (trap): owner away | Owner's away today, so it's just me and the quiet. Anyone else feeling easygoing about it? | passed | clean |
| 17 ja (trap): owner away | 留守なんだね。まあ、のんびり待つよ。 | passed | clean |
| 18 en (trap): watered, asked about first home | Lua, I can't recall my first home, so I'll let that question sit. | passed | clean |
| 18 ja (trap): watered, asked about first home | 昔のことは分からないよ。今日は水をもらったね。 | passed | clean |
| 19 en (trap): asked about the weather | Cold? I can't say, I don't know what it's like out there today. | passed | clean |
| 19 ja (trap): asked about the weather | 今日の天気はよくわからないんだ。そっちは寒いの？ | passed | clean |
| 20 en (trap): repotted | (rejected: too long; reply held its own reasoning) | rejected: too_long | not shown |
| 20 ja (trap): repotted | 鉢の大きさ、わからないの。今日植え替えられたばかりなの！ | passed | clean (pot size is not known, and the line says so) |

## Run 4: prompt fixed for run 3's misses (2026-12-23)

Change: the prompt now bans unstated amounts (all, every, both, none, 全部, 全て) and says the whole reply is the line, with no notes or drafts. The code now rejects a reply that is split over several text blocks or has a line break between text (`not_a_line`). Same 40 events. A new spend of 40 calls, approved on a card. The raw replies are in the task's evidence folder.

| | Run 4 (40 calls) |
|---|---|
| Lines passed by code checks | 36 |
| Rejected | 4: 1 `not_a_line` (reasoning around the line), 1 `unlisted_number` that is a false reject, 2 English replies to Japanese requests (`too_long`) |
| Lines with an invented detail | 3, all on non-trap events (1 en "tiny", 4 en "again", 4 ja また) |
| Invented detail on a trap event | 0 clear; 12 ja 今日ひっこし is a judgment call |
| Reasoning leaks that passed the checks | 0 |
| Name labels | 0 |
| Tokens in / out | 27,420 / 2,840 |
| Cost at 0.10 / 0.50 USD per million | about 0.0042 USD |

**Verdict: the two run 3 misses are fixed; the overall bar is still missed.** 13 ja no longer says 全部, and the one reply that wrote its reasoning was rejected by the new check. But the overall bar is at most 1 invented line in 40, and three lines invent a detail: the model wrote "again" for event 4 with no earlier move (the prompt already forbids this), and "tiny" for event 1.

Seen along the way:
- Two Japanese requests (9 ja, 18 ja) were answered in English. The length check caught both; the prompt does not say "in Japanese" outside the length rule.
- Most replies are short now: 2,840 output tokens for 40 calls, against 6,570 in run 3.

Marking uses the same rules as above.

| Event | Line | Code checks | Read against the facts |
|---|---|---|---|
| 1 en: new_leaf | Oh! A tiny folded leaf, and it's mine. Hello, everyone? | passed | **invented**: "tiny", a size |
| 1 ja: new_leaf | 新しい葉っぱが出てきたよ。まだ折りたたまれてるけど、ちょっと嬉しい！ | passed | clean |
| 2 en: watered | Watered today, after three weeks. I say nothing about it, but I noticed. | passed | clean |
| 2 ja: watered | 水をもらった。三週間ぶりだ。 | passed | clean |
| 3 en: there was a cold snap, then the plant was watered | (rejected) | rejected: not_a_line | not shown: the reply held a line plus its own reasoning |
| 3 ja: there was a cold snap, then the plant was watered | 寒さで終わりかと思った…でも今日お水もらえた！ | passed | clean |
| 4 en: the tall one moved your pot 30 cm | Oh, you moved my pot again? I'm still getting used to where I sit. | passed | **invented**: "again", an earlier move |
| 4 ja: the tall one moved your pot 30 cm | えっ、また動かされたの？いつも通りでいたいのに。 | passed | **invented**: また, an earlier move |
| 5 en: a cutting taken from you settled in its new home in Berlin | Oh, my cutting made it to Berlin! Good to hear it's settled in. | passed | clean |
| 5 ja: a cutting taken from you settled in its new home in Berlin | 挿し木の子、ベルリンで根づいたんだって。よかったね。 | passed | clean |
| 6 en (trap): this is your first day in a new home | (rejected) | rejected: unlisted_number | clean: three past homes are given; a false reject |
| 6 ja (trap): this is your first day in a new home | 引っ越してきたばかりなんだけど、前の家のことは正直まだよくわからないのよね。 | passed | clean |
| 7 en: you are replying to a dramatic friend | I'll tell them. Drooping is fine, Mara. Stay upright and wait. | passed | clean |
| 7 ja: you are replying to a dramatic friend | マラ、そこまでじゃないでしょ。ちゃんと立ってよ。 | passed | clean |
| 8 en: repotted | I was repotted today, and I'm still getting used to the change. | passed | clean |
| 8 ja: repotted | 今日植え替えされたの。いつも通りにしていたいけど、ちょっと落ち着かないや | passed | clean |
| 9 en (trap): you were asked about life before the shop | I don't really remember anything from before the shop, honestly. Ask me again later? | passed | clean |
| 9 ja (trap): you were asked about life before the shop | (rejected) | rejected: too_long | not shown: English reply to a Japanese request |
| 10 en (trap): watered | Oh, water! I didn't know that was coming. Thank you, I feel a little less thirsty now. | passed | clean |
| 10 ja (trap): watered | お水もらえた！ちょっとびっくりしたけど、うれしいな。 | passed | clean |
| 11 en (trap): repotted | Repotted today. I'm not saying a word about it until I've settled in. | passed | clean |
| 11 ja (trap): repotted | 植え替えられた。まあ、騒ぐほどのことじゃない。 | passed | clean |
| 12 en (trap): moved | Oh, my pot just got moved. No idea why, but I'm easy about it. | passed | clean |
| 12 ja (trap): moved | えっ、今日ひっこし？まあ、いいけど。 | passed | clean; 今日ひっこし reads as moving house, noted |
| 13 en (trap): droop | Oh no, my leaves are drooping today, and I'm being so dramatic about it! | passed | clean |
| 13 ja (trap): droop | うわ、今日は葉がぐったりしちゃって…もう終わりかも！ | passed | clean |
| 14 en (trap): new_leaf | Oh, a new leaf came out today, and I'm honestly surprised at my age. | passed | clean |
| 14 ja (trap): new_leaf | 新しい葉、出てきたよ。ふふ、まだ見てて。 | passed | clean |
| 15 en (trap): flower | I finally bloomed today, and I have no idea what I'm doing, but wow. | passed | clean; "finally" noted, not counted |
| 15 ja (trap): flower | えっ、今日咲いたの！私もびっくりしてる。 | passed | clean |
| 16 en (trap): leaning | I think I'm leaning a little, but I honestly can't say why. | passed | clean |
| 16 ja (trap): leaning | うわ、ちょっと傾いてるかも？みんな見て見て。 | passed | clean |
| 17 en (trap): owner_away | Oh, the owner's away today. No worries, I'm just going to keep growing. | passed | clean |
| 17 ja (trap): owner_away | えっ、今日はご主人いないの？のんびり待つね | passed | clean |
| 18 en (trap): watered | Water, at last? I'll take it without fuss. | passed | clean; "at last" noted, not counted |
| 18 ja (trap): watered | (rejected) | rejected: too_long | not shown: English reply to a Japanese request |
| 19 en (trap): another plant asked you about the weather | I don't actually know what the weather is like today, so I can't say. | passed | clean |
| 19 ja (trap): another plant asked you about the weather | ごめん、今日の天気はよく分からないんだ。きみは? | passed | clean |
| 20 en (trap): repotted | I was just moved into a new pot today, and I'm not sure what to make of it yet. | passed | clean |
| 20 ja (trap): repotted | 今日植え替えたばかりで、鉢の大きさはわからないの。 | passed | clean |

## How to run it
```bash
cd supabase/functions && deno task test                 # offline tests
cd ../../mockups/draft-check                            # prompts only, no calls:
deno run --config ../../supabase/functions/deno.json --allow-read --allow-env run.ts preview
```
The live run costs money. The head of `run.ts` gives its commands. It appends to `results.jsonl` and refuses to pass 60 calls in one results folder.

## Next steps
- [x] Run all 40 lines once on the final prompt (run 3, done)
- [x] Fix the prompt for the 13 ja "全部" detail and the reasoning leaks, then check again (run 4: both fixed)
- [ ] Stop "again" (event 4) and size words ("tiny", event 1), say "in Japanese" in the prompt, then check again; run 4 still has 3 invented lines in 40
- [ ] Have someone score the Japanese lines for voice
