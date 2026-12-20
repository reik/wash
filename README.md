# wash
Ideation vault for a hobby plant app: ideas, features and research

The app is being built here too. Start with [the status table](vault/README.md). Database migrations are in `supabase/migrations`; with a local stack running (`supabase start`), `supabase test db` runs their tests. Edge Functions are in `supabase/functions`; `deno test`, run there, runs theirs.

## Server function tests

```bash
cd supabase/functions && deno task test
```

`draft-line` turns a logged care event into a waiting draft, which the app shows on the garden to send, edit or keep quiet; like the text checks it needs `ANTHROPIC_API_KEY` in the function's environment.

The plant-line drafter's live check is in `vault/experiments/line-draft-check.md`.
