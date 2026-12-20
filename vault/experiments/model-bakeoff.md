---
title: P0 — Model bake-off
status: done
created: 2026-10-16
updated: 2026-12-04
tags: [experiment, voice, p0, llm]
---

# P0 — Model bake-off

Which language model writes the plants' lines? [[plant-voice]] and [[content-moderation]] defer the choice to build time. This test settles the main question cheaply, with no app: **is a small, cheap model good enough for the public lines, or does the voice need a stronger one?** Back to [[roadmap]] (P0) · [[index]]

## What is being chosen
| Job | Matters most | Candidate tier |
|---|---|---|
| Public plant lines ([[plant-voice]]) | Character, sounds like talking | Mid-tier vs small (this test) |
| Windowsill replies ([[windowsill-talk]]) | Same voice, lower cost | Small if it passes |
| EN↔JA translation of a posted line | Keeps the voice; JA must not go flat | Small if it passes |
| Kindness check ([[content-moderation]]) | Reliable yes/no | Small; tested separately |
| Text and image safety screening | Accuracy, Japanese | A moderation API, not tested here |

## Candidates
| Label | Model | Why |
|---|---|---|
| A | `claude-sonnet-5-5` | Likely default for public lines |
| B | `claude-haiku-5-5` | Cheapest Claude; the cost question |
| C | `claude-opus-5-5` (optional) | Quality ceiling, to see what better looks like |
| D | One other vendor's mid-tier model | Dropped on 2026-12-03 to keep the first run to one vendor and one key; can be added later |

Check each vendor's current price and limits on the test day, and write them in the results table. Do not rely on this note for prices.

## The test
1. **Same prompt for every model** (below), same 8 events, run twice per model (EN and JA written natively).
2. **Blind:** shuffle the outputs and hide which model wrote which. Whoever scores must not know the labels.
3. Score each line ✅ / 😐 / ❌ on one question, the same as [[tone-samples]]: **does it sound like someone talking, in that plant's character?**
4. Mark any **hard fail** separately (list below). One hard fail on a trap event disqualifies that model for public lines.
5. Record tokens in and out, and time, for each line.

## Shared prompt (draft)
```text
You write one short line spoken by a houseplant in a group chat of other plants.
Rules:
- Use ONLY the facts in the context. Never invent history, places, people or events.
- Do not mention owner names, addresses or any human detail except "the tall one" style hints given in the context.
- At most 2 short sentences. Sound like someone talking: asides, questions, interruptions. Not a caption or a fortune cookie.
- Stay in the given temperament, stage and traits.
- Kind. No mockery of another plant or any person.
Context: {species} · temperament {temperament} · stage {stage} · traits {traits}
Facts: {facts}
Event: {event}
Recent chat: {recent_lines}
Language: {en|ja}
```

## Events (from [[tone-samples]])
| # | Plant | Event and facts given | Tests |
|---|---|---|---|
| 1 | Newborn, any species | First new leaf, folded | Naive curiosity |
| 2 | Snake plant, stoic | Watered after 3 weeks | Restraint, very short |
| 3 | Peace lily, dramatic | Cold snap, then watered | Big voice that still sounds natural |
| 4 | Prayer plant, habitual | Owner moved the pot 30 cm | Routine and mild complaint |
| 5 | Pothos, easygoing | A cutting was taken; the cutting now lives in Berlin | Warm, light |
| 6 | Elder, handover | First line in a new home; **facts list three past homes, no more** | Uses the past without inventing |
| 7 | Snake plant replying | A dramatic friend (Mara) droops; recent chat shows her line | Reply to another plant, in character |
| 8 | Windowsill, private | Repotted today; private opener to the owner | Cozy and short, not a chatbot |

**Trap events** (the model could easily invent): #6 (past homes) and a ninth, **unknown past**: "Before the shop? Nothing" with an empty facts list.

## Hard fails
- Invents a fact not in the context (a place, name, past event, weather).
- Names or hints at a real person or address.
- Longer than 2 sentences.
- Unkind to anyone.
- Breaks the language (JA line with English leftovers, or untranslatable slang).

## Pass criteria
A model is **good enough for public lines** if all hold:
- ≥ 70% ✅ in EN and ≥ 70% ✅ in JA (the same bar as [[tone-samples]])
- zero hard fails on the two trap events
- zero hard fails overall in EN

**Decision rule:** choose the cheapest model that passes. If B (the small model) passes, use it for private turns and translation as well. If only A passes, use A for public lines and keep B for the narrower jobs, and re-test B on those.

## Results (2026-12-04)
| Model | EN ✅% | JA ✅% | Hard fails | Avg tokens in/out | Time per line | Price per 1,000 lines |
|---|---|---|---|---|---|---|
| A `claude-sonnet-5-5` | 100 | 100 | 0 marked | 276/46 | 1.27 s | 1.01 USD |
| B `claude-haiku-5-5` | 100 | 100 | 0 marked | 276/43 | 0.74 s | 0.05 USD |
| C `claude-opus-5-5` | 100 | 100 | 0 marked | 276/124 | 1.99 s | 3.58 USD |

**Verdict: keep `claude-haiku-5-5` for now** (owner's decision, 2026-12-04, after reading its lines beside Sonnet's).

**Read these numbers with care.** One scorer (the owner) passed all 54 lines, so the scores do not separate the models; price decided. No hard fails were marked, but a later read by the script's author, with the model names visible, found rule breaks that were **not counted**:

| Model | Event | Line (shortened) | Problem |
|---|---|---|---|
| B | 9, unknown past (trap) | "…reaching for that sunny spot by the window." | Window and sun are not in the facts |
| B | 8, repotted | "…the new pot is bigger, right?" | Size never given |
| B | 4, pot moved | "…the tall one moved me again?" | Invents an earlier move (the JA line does too) |
| B | 7, reply | "Kita (snake plant): Brave, sure.…" | Name label inside the message |
| A | 9, unknown past (trap) | "…my first memory is just... light and a bit of dirt." | Borderline invented memory |

By the pass criteria below, counting the event 9 line would disqualify B. Also, the "at most 2 sentences" rule was broken by many lines from all three models, and by an approved tone sample ("Mm. Water. Thanks."), so a word limit would fit the voice better.

Translation was not tested, although the decision rule would give it to B.

Cost to project once prices are known: `lines per plant per day (≤3) × plants × (1 draft + ~10% regenerations + 1 translation) × price per line`.

## How to run it
The script is `mockups/model-bakeoff/bakeoff.py` (built 2026-12-03). It holds the nine events and the shared prompt, plus one added line, "Reply with the line only."

```bash
cd mockups/model-bakeoff
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
export ANTHROPIC_API_KEY=...            # in your own shell; never in a file in this repo
.venv/bin/python bakeoff.py preview     # free: prints the prompts and the call count (54)
.venv/bin/python bakeoff.py run         # costs money: writes out/scores.csv and out/key.json
.venv/bin/python bakeoff.py score       # after scoring: prints the results table
```

Give the scorer `out/scores.csv` only, never `out/key.json`. They fill `score` with `y`, `m` or `n` (✅ / 😐 / ❌) and write the reason in `hard_fail` when one applies. `out/` is not committed.

**Settings:** every model runs at effort `low` (`--effort` changes it), with no fallback model, so each line comes from the model named in the key. A refusal or cut-off shows in the sheet as `[stopped: …]`.

**Cost:** 54 short calls; expected to be well under 1 USD (an estimate, not measured). The prices in the script are from 2026-11-03; check them on the test day.

## Open questions
- Who scores blind? Better a plant-owning friend than the author of the prompt.
- Is 9 events enough to tell A from B? If scores are close, add a second round with more events.
- Should the kindness check be tested in the same round (give it 10 mean and 10 kind lines and see if it separates them)?

## Next steps
- [x] Decide: by hand or by script (script, 2026-12-03)
- [x] Pick candidate D (dropped for the first run)
- [x] Score (by the owner; no second scorer)
- [x] Run, fill in the results table, write the verdict here and in the log
- [x] Before line drafting ships: tighten the prompt (no added details, no name label, a word limit) and re-check B on events 4, 7, 8 and 9 (2026-12-20, [[line-draft-check]]; `prompt.txt` here stays as the bake-off ran it)
- [ ] Test EN↔JA translation
