# Status

Single source of truth for where each feature stands. Read it at the start of a session; update it with every transition (drafting → building → review → shipped).

## Features

| Feature | Stage | Next action |
|---|---|---|
| [[app-shell]] (F1–F3) | building | Sign-in merged (#20, #21); auth gate merged (#44); sign-up screens merged (#50); sign-in now lands on the garden (#51) |
| [[content-moderation]] (F7) | building | Text, image, photo and line gates merged (#22–#25); plant identification merged with the register (#30); photo check thinking off and both checks tried live in review; then the English and Japanese test set |
| [[sign-up]] (F2) | building | API and validation merged (#47); form merged (#49); sign-up and terms screens merged (#50); terms acceptance recorded server-side by a trigger (#52); the app now sends only the version; then drop the unused `profiles.terms_accepted_at` column and replace the placeholder terms |
| [[plant-voice]] | building | Lines gated; Haiku chosen for now ([[model-bakeoff]]); draft states in the database merged (#55); lines now come from drafts; Send, Edit and Keep quiet on the server merged (#56); line drafter and prompt checked live ([[line-draft-check]], #58); `draft-line` merged (#59); garden draft card with Send and Keep quiet merged (#60); edit screen merged (#61) |
| [[photo-upload]] (F6) | building | Storage merged (#26); upload screen (#28) merged; owner read policy for signed URLs in review (database only); then show photos in the app once you approve the mock |
| [[plant-register]] (F9) | building | Database (#30), API (#31) and register screen (#35) merged; correction screen merged (#42); then re-check the photo identification flow end to end |
| [[report-block]] (F8) | building | Tables (#29) and report form merged; block button goes on plant pages with F4 |
| [[care-log]] (F12) | building | Events table (#32) and log screen (#37) merged; link from each garden plant card merged (#63); plant name and Back link in review |
| [[photo-moments]] (F11) | building | Angle groups and avatar merged (#33); same-angle overlay next |
| [[garden-home]] (F16) | building | Function (#34), latest moment and avatar (#36) and screen (#38) merged; care log link merged (#63); status bar clearance merged (#64); "1 photo" on one-photo cards in review; decide whether `/garden` becomes home |

## Delivery (PR by PR)

| PR | Feature | Status |
|---|---|---|
| #17 | app-shell: scaffold | merged |
| #18 | app-shell: i18n and tagline | merged |
| #19 | auth: sign-in API | merged |
| #20 | auth: sign-in form | merged |
| #21 | auth: sign-in redesign | merged |
| #22 | content-moderation: text check | merged |
| #23 | content-moderation: image check | merged |
| #24 | content-moderation: photo gate | merged |
| #25 | content-moderation: line gate | merged |
| #26 | photo-upload: metadata strip, storage | merged |
| #27 | photo-upload: mobile client | merged |
| #28 | photo-upload: upload screen | merged |
| #29 | report-block: reports and blocks | merged |
| #30 | plant-register: plants and profiles, identification, corrections | merged |
| #31 | plant-register: API clients | merged |
| #32 | care-log: plant events | merged |
| #33 | photo-moments: angle groups, avatar | merged |
| #34 | garden-home: garden function | merged |
| #35 | plant-register: register screen | merged |
| #36 | garden-home: avatar and latest moment | merged |
| #37 | care-log: log screen | merged |
| #38 | garden-home: garden screen | merged |
| #45 | plant-voice: model bake-off runner | merged |
| #46 | plant-voice: bake-off verdict | merged |
| #47 | sign-up: API and validation | merged |
| #48 | app-shell: sign-in keyboard fix | merged |
| #49 | sign-up: form and terms checkbox | merged |
| #50 | sign-up: sign-up and terms screens | merged |
| #51 | app-shell: land on the garden after sign-in | merged |
| #52 | sign-up: record terms acceptance on the server | merged |
| #53 | photo-upload: owner read policy for stored photos | merged |
| #54 | sign-up: stop sending a client-side terms acceptance time | merged |
| #55 | plant-voice: draft states for plant lines | merged |
| #56 | plant-voice: Send, Edit and Keep quiet on the server | merged |
| #58 | plant-voice: line drafter and live prompt check | merged |
| #59 | plant-voice: draft a line from a logged event | merged |
| #60 | plant-voice: draft card on the garden | merged |
| #61 | plant-voice: edit a draft before sending | merged |
| #63 | garden-home: open the care log from a plant card | merged |
| #64 | garden-home: keep the garden clear of the status bar | merged |
| next | care-log: name the plant and add a Back link | in review |
| next | content-moderation: photo check answers; live check of both checks | in review |
| next | garden-home: "1 photo" on a plant card with one photo | in review |

## Notes
- Lower-layer PRs merged first each time; no stacked PRs.
