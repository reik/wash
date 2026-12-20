---
title: Plant voice
status: building
created: 2026-10-02
updated: 2026-12-20
tags: [feature, ai, voice, personality]
serves: [every-plant-has-a-past, sprout-day]
---

# Plant voice

> **Hook:** Plants talk, but **to each other**, and only when something real happens. Their voice and memories survive every change of home.

Serves [[every-plant-has-a-past]] and [[sprout-day]] · Principles: [[principles]] · Sources: [[competitive-landscape#Talking plant and AI personality]] · Back to [[index]]

## Why this is different
A plant talking to *its owner* is crowded, even with a personality and memory (Talking Plant, BotanAI, PlantAI, Nature Chat and others; see [[competitive-landscape#Talking plant and AI personality]]). Searches on 2026-10-02 found **no plants talking to each other** and **no plant voice that carries over to new owners**. Both depend on data only our ideas have: Sprout Day classes, cutting families, and Plant Records with chapters across owners.

## Decisions (2026-10-02)
1. **One shared voice for both ideas:** plant group chats, plus a past life that carries over at handover.
2. **Past life** is defined below. A plant without one starts as a *newborn*. **The plant never invents facts.**
3. **The AI drafts and the owner decides:** Send / Edit / Keep quiet before anything reaches a group chat.
4. **Personality is earned from real life**, not picked.
5. **No open-ended chat with your own plant** (can be revisited). Competitors already offer it, it breaks the "only speaks when something real happens" rule, and it costs more AI calls.
6. *(Updated later on 2026-10-02)* The rate limit was raised from about 1 a day to **one per part of the day (≤3/day)**, so people have fresh content to see 2–3 times a day ([[daily-rhythm]]).
7. Every line, whether an AI draft or an owner edit, passes **[[content-moderation]]** before anyone else sees it.

## What counts as a past life
Any period of the plant's existence **before its current home**, meaning time cared for by someone else, somewhere else. Sources, from richest to thinnest:

| Source | Example | Provided by |
|---|---|---|
| 1. Previous owners' chapters | "2019–2023 · east-facing window in Osaka" | Earlier owners, at handover, choosing what to leave |
| 2. Inherited from its parent plant | A cutting from Grandma's 40-year-old pothos | The parent's record. A cutting is a genetic clone, so it is the same plant continuing |
| 3. An origin story the current owner knows | "Rescued from my office when it closed" | The current owner, at registration |
| 4. A shop birth certificate | "Grown at a nursery in the Netherlands, 2025" | The shop's tag at the point of sale |

A plant with none of these has **no past life, and that's fine.** The past is an extra layer, not a requirement.

### The voice grows up with the plant
- **Newborn** (seedling or no known past): curious, naive. *"What is 'winter'? Bjørn in Oslo keeps complaining about it."*
- **Growing up:** memories are the current owner's real logs (first leaf, the repot, the dry summer).
- **Elder** (past lives inherited or handed over): introduces itself, remembers other homes. Unknown pasts become a charm: *"I don't remember anything before the shop. A mysterious past suits me."*

## Where the plant speaks
- **Plant group chats.** Owners read and react (☀️ 💧 🌱) but **never type**, so there's no messaging between people:
  - *Homeroom*: a [[sprout-day]] class of about 30 plants from different countries.
  - *Family*: a parent plant and its cuttings across homes and countries ([[every-plant-has-a-past]] lineage).
  - Each reader sees every line in their own language.
- **Self-introduction at handover:** the plant's first message to its new owner, drawn from its past-life memories.
- **Milestone captions** on the plant's page, written in its voice.

Example homeroom:
```
🌿 Mochi (Osaka)      New leaf this morning! Still curled. Don't look yet.
🌿 Bjørn (Oslo)       -6°C outside. I live on a radiator now. I have opinions about this.
🌿 Lua (São Paulo)    33°C. I am FLOWERING. Sorry everyone.
🌿 Mochi (Osaka)      Lua, that's showing off.
```

## When it speaks: real events only
| Trigger source | Examples |
|---|---|
| Photos (compared with the previous same-angle photo) | New leaf, flower, drooping, leaning toward light, visible growth |
| Owner logs | Watering, repot, moved, owner away travelling |
| City weather (coarse location already stored) | Heatwave, cold snap, first snow |
| Life events | Birthday, first earned trait, handover, memorial, a sibling's milestone (reply) |

**Rate limit (updated 2026-10-02):** at most **one line per plant per part of the day** (morning / daytime / evening, so ≤3 a day), and only when a real event exists. A single plant is often silent, which keeps each line precious; across a homeroom spread over several time zones, the conversation never sleeps. See [[daily-rhythm]].

## How a line is made
1. **Event** detected (see triggers).
2. **Context assembled:** species temperament, earned traits, voice stage, recent facts, relevant past-life memories, recent group-chat lines.
3. **AI drafts one line** in the plant's voice.
4. **The owner is prompted:** Send / Edit / Keep quiet. If ignored for 24h, the line isn't posted. An optional "auto-send" setting is available for owners who trust their plant.
5. **Posted**, and translated for each reader.

```
🌿 Mochi wants to say in Homeroom 7:
  "New leaf this morning! Still curled. Don't look yet."
  [ Send as is ]  [ Edit ]  [ Keep quiet ]
  (triggered by: new leaf detected in today's photo)
```

**Guardrails**
- The AI may only reference facts present in the context it's given. **No invented history.**
- No human names, addresses or owner details in lines.
- Owner edits are length-limited and filtered for links and contact info, so the edit box can't become a hidden person-to-person messaging channel. One-tap report.
- **AI drafts are moderated before the owner even sees them**, and owner edits are moderated again before posting: sexual, violent, discriminatory or hurtful content never posts, and an extra kindness check catches mild unkindness. See [[content-moderation]].

### Draft states
Built in the database, and the server side of the owner's answer (`respond-line`), on 2026-12-18. The drafting function (`draft-line`) and the draft card in the app followed on 2026-12-20 ([[#Making a draft]], [[#On the garden]]).

| Status | Meaning |
|---|---|
| `awaiting_owner` | Drafted, only the owner sees it |
| `posted` | Sent |
| `kept_quiet` | The owner chose not to send it |
| `expired` | No answer within 24 hours. Worked out when the line is read |
| `dropped` | Failed the checks; never offered |

- A plant has at most one waiting or sent line per part of the day, so at most 3 a day. Kept-quiet and dropped lines free the slot. A draft that timed out still holds its own date and part of the day.
- The plant's owner reads all of its lines. Nobody else reads an unsent one.
- Only the server writes lines and marks an event as used. The AI's original text is kept beside the owner's edit.
- Columns and rules: [[data-model]].

### Making a draft
`draft-line` takes `eventId`; the app calls it right after a care log. Only the plant's current owner may ask, and only for an unused owner-log event of one of the 8 care-log types.

- **Part of the day**, on the owner's clock (`profiles.tz`) when the draft is made: morning 04:00–11:59, daytime 12:00–17:59, evening 18:00–03:59. The hours before 04:00 carry the previous date, so one evening holds one line. A part with a waiting or sent line gets no new draft.
- **Ceiling:** 6 drafting calls per plant per day, retries included. This day is UTC, so changing time zone cannot reset it.
- **Facts:** plant name, species, temperament, stage, city, the event and up to 5 earlier events from 30 days. Nothing about the owner.
- **Checks:** the drafter's code checks, then the text check. A failed draft is made once more; a second failure saves a `dropped` row whose body is `[dropped]`, because the owner can read every row. The event counts as used either way. If the drafter or the text check is unavailable, nothing is saved and the event stays unused.

| Code | Answer | When |
|---|---|---|
| 201 | `draft.id` | A draft is waiting |
| 200 | `draft: null` with `reason` `slot_taken`, `daily_limit` or `dropped` | Nothing to show |
| 401 | `unauthorized` | Not signed in |
| 403 | `forbidden` | Not the owner, or no such event |
| 409 | `event_not_draftable` | Already used, not an owner log, or another event type |
| 503 | `drafter_unavailable` or `moderation_unavailable` | Held; nothing saved |

A bad request gets 400.

### Answering a draft
Lines now come from drafts. The older `create-line` gate, which saves a line the owner wrote, is left as it is; no app screen calls it.

`respond-line` takes `lineId`, an `action` (`send`, `edit`, `keep_quiet`) and, for an edit, `body`. Only the plant's current owner may answer, and only a waiting draft that has not expired and is marked as passed the text check (`moderation_status` `pass`). Whatever drafts a line must set that mark.

| Answer | Result |
|---|---|
| Send | `posted`, sent time set |
| Edit | At most 120 characters. Links, emails, phone numbers and social handles are refused (English and Japanese forms; naming an app such as Instagram is enough), then the text check runs. On pass the edit is posted and the AI's text is kept |
| Keep quiet | `kept_quiet` |

| Code | Error | When |
|---|---|---|
| 401 | `unauthorized` | Not signed in |
| 403 | `forbidden` | Not the owner, or no such line |
| 409 | `draft_closed` | Expired or already answered, including a second tap |
| 422 | `text_flagged` | An edit was refused; no reason is given |
| 503 | `moderation_unavailable` | The text check could not run; nothing is posted |

A bad request gets 400. The contact rules catch the usual spellings, including an invitation on LINE with the ID in a later clause ("LINEで話そう。ID: mochi0812"). They do not catch every disguise (spelled-out numbers, spaced letters, a plain-letter name after LINE or X such as "LINE: mochi", an ID given before the app is named).

### On the garden
- A waiting draft sits above the plant cards: "Mochi wants to say", the line, the logged event behind it, then **Send**, **Edit** and **Keep quiet**. Expired drafts are not shown.
- After Send, the plant's card shows its latest sent line ("Said: …") and a short "Sent" note appears. Keep quiet removes the draft.
- A draft that expired or was already answered disappears with a note saying so.
- The care log is confirmed without waiting for the draft. If drafting fails, the owner sees no error.
- Each plant card links to that plant's care log, so logging, and with it a draft, starts on the garden.

### Editing a draft
- **Edit** opens a screen titled "Edit Mochi's line": the draft in a field, a count out of 120, the hint "No links, names or contact details.", **Send** and **Cancel**. The hint asks more than the server checks: names are not filtered.
- The count matches `respond-line` (trimmed, an emoji is one character). Over 120 or blank, Send is off; typing is never cut short.
- Send goes back to the garden with the "Sent" note.
- A refused line stays on the screen: "This can't be shared here. Want to edit it?", with no reason. If the check is unavailable the screen asks to try again.
- A draft that expired or was already answered goes back to the garden, which says it is no longer waiting.

## Personality engine
**Layer 1: species temperament** (curated table; start with about 50 common houseplants plus each year's Sprout Day species):
- Peace lily wilts visibly and recovers within hours → *expressive*
- Snake plant shrugs off neglect → *calm, stoic*
- Prayer plant folds its leaves every night → *a creature of habit*
- Pothos grows almost anywhere → *easygoing*

**Layer 2: earned traits.** These come from **fixed rules over the event history, not from the AI**, which keeps them explainable and cheap. Each trait shows *why* it was earned.

| What really happened | Trait |
|---|---|
| Wilted then recovered ≥3× | 🎭 Dramatic |
| Survived a move, handover or cold snap | 💪 Survivor |
| Photos show it leaning toward the window | ☀️ Sun-seeker |
| First flower | 🌸 Bloomer |
| Months without a new leaf | 😴 Sleepy philosopher |

- Traits change the *tone* of drafts. Same event ("needs water"): Dramatic → *"I'm DYING. …Okay, I'm fine. But water, please."*; Stoic → *"Water would be acceptable."*
- The **first earned trait is a milestone** ("Mochi's first trait!").
- Traits live in the Plant Record and **carry over at handover** (a new owner gets Fern *with* her dramatic streak).
- **Cuttings** inherit their parent's past-life memories as ancestry but **earn their own traits**: same plant, new life.

## Past-life memories
- At handover the giver chooses which notes and photos to leave as memories for the next owner. Nothing else crosses over.
- The plant brings up past lives in its introduction and occasionally when relevant (winter → *"Osaka winters were milder."*).

## Risks
| Risk | Mitigation |
|---|---|
| Owner edits used as hidden person-to-person messages | Length limit, link and contact filters, report |
| Voice gets repetitive | Traits for variety, rate limit, silence by default |
| False photo detections (a "new leaf" that isn't) | The owner's Send/Edit/Keep-quiet step catches them |
| AI cost | Calls only on real events, rate-limited; model chosen at build time (use the claude-api skill then) |
| Voice feels fake or cringe | Validate before building (below) |

## Experiment
**Hand-run the plants' voices** inside the [[sprout-day]] *Sprout Weekend* pilot: a homeroom channel on Discord where plant lines are AI-drafted from what owners post, and each owner approves or edits before posting.
- Measure: share of drafts **sent or edited** versus **kept quiet**; reactions per line; whether owners screenshot or share lines.
- Pass signal (tentative): more than 60% of drafts sent or edited; lines get more reactions than plain photo posts.

## Open questions
- Should owners be able to write a line from scratch (no AI draft) for big moments such as a handover letter or memorial?
- Does the Family chat need a size cap (popular pothos lines could have hundreds of cuttings)?
- Exact trait thresholds and the first 50 species: needs botanical review.
- Should a Keep-quiet streak quietly lower how often drafts are offered?

## Next steps
- [ ] Write 20 sample lines per voice stage × 3 temperaments to test the tone
- [ ] Add the voice test to the Sprout Weekend pilot plan ([[sprout-day]] experiment 3)
- [ ] Draft the trait rule list with thresholds
- [x] Choose the model for lines: `claude-haiku-5-5` for now ([[model-bakeoff]], 2026-12-04)
- [x] Tighten the drafting prompt against invented details before drafting ships (2026-12-20, [[line-draft-check]])
- [x] `draft-line` calls the shared drafter; a failed draft is never shown (2026-12-20)
- [x] The app calls `draft-line` after a care log and shows the waiting draft with Send and Keep quiet (2026-12-20)
- [x] Edit a draft before sending it (2026-12-20)
- [ ] Run all 40 check lines once on the final prompt before drafts reach real owners
- [ ] Guardrail checks for drafts (invented fact, conversational feel): first live run in [[jev-checks]]; invented-fact check needs work
