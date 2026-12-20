-- Server-only writes behind the draft-line function (vault/features/plant-voice.md,
-- "Making a draft"). Run with `supabase test db`; everything is rolled back.

begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-0000000000a1', 'ann@example.test', '{"terms_version": "v1"}');

insert into public.profiles (id, nickname, locale, tz, tz_band)
values ('00000000-0000-4000-8000-0000000000a1', 'Ann', 'en', 'Asia/Tokyo', 'apac');

insert into public.plants (id, owner_id, name, stage, city, country_code, tz_band, climate_class, short_code)
values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'Mochi', 'growing', 'Tokyo', 'JP', 'apac', 'temperate', 'draftwrit1'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a1', 'Pothos', 'growing', 'Tokyo', 'JP', 'apac', 'temperate', 'draftwrit2');

insert into public.plant_events (id, plant_id, type)
values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c1', 'watered'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000c1', 'new_leaf');

set local role service_role;

select is(
  (select count(*) filter (where public.claim_draft_call('00000000-0000-4000-8000-0000000000c1')) from generate_series(1, 8)),
  6::bigint,
  'a plant gets six drafting calls in a day'
);
select ok(public.claim_draft_call('00000000-0000-4000-8000-0000000000c2'), 'each plant has its own count');

update public.draft_calls set day = day - 1;
select ok(public.claim_draft_call('00000000-0000-4000-8000-0000000000c1'), 'the count starts again the next day');

select isnt(
  public.save_draft_line('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a1',
    'Oh, water.', 'en', 'morning', '2026-12-18', 'awaiting_owner'),
  null,
  'a passed draft is saved'
);
select results_eq(
  $$select status, moderation_status, draft_body, moderation_checked_at is not null, expires_at = created_at + interval '24 hours'
    from public.lines where event_id = '00000000-0000-4000-8000-0000000000e1'$$,
  $$values ('awaiting_owner', 'pass', 'Oh, water.', true, true)$$,
  'it waits for the owner, marked as checked, for 24 hours'
);
select ok(
  (select voice_consumed from public.plant_events where id = '00000000-0000-4000-8000-0000000000e1'),
  'its event is marked used'
);
select is(
  public.save_draft_line('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a1',
    'Again.', 'en', 'daytime', '2026-12-18', 'awaiting_owner'),
  null,
  'a used event gives no second line'
);
select is(
  public.save_draft_line('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000a1',
    'A leaf.', 'en', 'morning', '2026-12-18', 'awaiting_owner'),
  null,
  'a taken part of the day gives no second line'
);
select ok(
  not (select voice_consumed from public.plant_events where id = '00000000-0000-4000-8000-0000000000e2'),
  'and leaves the event unused'
);

select public.save_draft_line('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000a1',
  '[dropped]', 'en', 'daytime', '2026-12-18', 'dropped');
select results_eq(
  $$select status, moderation_status, draft_body, expires_at
    from public.lines where event_id = '00000000-0000-4000-8000-0000000000e2'$$,
  $$values ('dropped', 'fail', null::text, null::timestamptz)$$,
  'a dropped row is marked as failed and keeps no draft'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';

select throws_ok(
  $$select public.claim_draft_call('00000000-0000-4000-8000-0000000000c1')$$,
  '42501', null, 'an owner cannot spend or probe the ceiling'
);
select throws_ok(
  $$select public.save_draft_line('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000a1',
    'Forged.', 'en', 'evening', '2026-12-18', 'awaiting_owner')$$,
  '42501', null, 'an owner cannot save a line as checked'
);

select * from finish();
rollback;
