---
title: Sign up (F2)
status: building   # drafting → building → review → shipped
created: 2026-12-04
updated: 2026-12-17
tags: [feature, p1, auth, safety]
serves: [every-plant-has-a-past]
---

# Sign up (F2)

> **Hook:** A new person can make an account with an email and a password, in English or Japanese, and start their garden.

Serves: [[every-plant-has-a-past]] · Roadmap: [[roadmap]] (P1, step 1: F2) · Builds on [[app-shell]] · Terms rule: [[content-moderation]] · Back to [[index]]

## Why this is needed
The auth gate sends signed-out visitors to sign-in, and the app has no way to create an account.

## Decisions (2026-12-04)
- **Email and password only.** No name or photo is asked for; the plant is the protagonist ([[principles]]).
- **Password is 8 to 72 characters.** 72 is the longest the auth server accepts.
- **No "repeat password" field.** The field has a show button instead.
- **Terms must be accepted.** The accepted version and time are saved with the account.
- **The server keeps the record (2026-12-15).** The app sends the terms version in the sign-up metadata. A database trigger copies it into `terms_acceptances` with the server clock and refuses an account that sends none. The table is read-only for the person it belongs to. It lives apart from `profiles` because a profile is only created at plant registration, after sign-up.
- **The terms text is a placeholder** until the owner writes the real one. It must be replaced before any release.

## How it works
- `signUpWithPassword` creates the account and reports whether the email still needs confirming. Local Supabase signs in at once; a hosted project may require confirmation.

## Risks
| Risk | Mitigation |
|---|---|
| Terms acceptance was stored in user metadata, which the user can edit | Done: a server-written table, written by a trigger, read-only for the user |
| Any account made without a terms version is refused, including admin-API accounts | The dev seed loader sends `seed`; future sign-in methods must send a version too |
| Placeholder terms shipped by mistake | The text says it is a placeholder; open next step below |

## Experiment
None. This is build work.

## Open questions
- Real terms of use and community guidelines text (owner).
- Is email confirmation required on the hosted project?
- Age requirement at sign-up.

## Next steps
- [x] Vault note, README row, kanban card
- [x] Sign-up API and validation (#47)
- [x] Sign-up form with terms checkbox (EN and JA) (#49)
- [x] Sign-up screen, terms screen, link from sign-in and redirect rules
- [x] Fix the auth gate: after sign-in the app lands on the garden, not the home screen
- [x] Record terms acceptance in a server-written table (database only; tested with pgTAP)
- [x] Stop the app sending its own `terms_accepted_at`; the server records the time (the metadata copy was editable)
- [ ] Drop the unused `profiles.terms_accepted_at` column
- [x] Check sign-up end to end against the local stack (2026-12-17): a version is accepted with the server clock; no version or a blank one is refused with `terms_not_accepted` and no account is made
- [ ] Replace the placeholder terms
