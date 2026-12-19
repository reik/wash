-- Draft states for plant lines (vault/features/plant-voice.md, "Draft states").
-- Run with `supabase test db`. pgTAP runs inside a transaction that is rolled
-- back, so nothing is left in the database.

begin;
create extension if not exists pgtap with schema extensions;

select plan(23);

-- Ann owns Mochi. Bo owns another plant and once wrote lines for Mochi, as a
-- previous owner would have after a handover.
insert into auth.users (id, email, raw_user_meta_data)
values
  ('00000000-0000-4000-8000-0000000000a1', 'ann@example.test', '{"terms_version": "v1"}'),
  ('00000000-0000-4000-8000-0000000000a2', 'bo@example.test', '{"terms_version": "v1"}');

insert into public.profiles (id, nickname, locale, tz, tz_band)
values
  ('00000000-0000-4000-8000-0000000000a1', 'Ann', 'en', 'Asia/Tokyo', 'apac'),
  ('00000000-0000-4000-8000-0000000000a2', 'Bo', 'en', 'UTC', 'emea');

insert into public.plants (id, owner_id, name, stage, city, country_code, tz_band, climate_class, short_code)
values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'Mochi', 'growing', 'Tokyo', 'JP', 'apac', 'temperate', 'draftstat1'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a2', 'Pothos', 'growing', 'Paris', 'FR', 'emea', 'temperate', 'draftstat2');

insert into public.plant_events (id, plant_id, type)
values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c1', 'watered');

set local role service_role;

-- One line in each status, written the way the Edge Functions write them.
insert into public.lines
  (id, plant_id, author_id, body, locale, status, event_id, daypart, spoken_date, draft_body, created_at)
values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
   'Oh, water.', 'en', 'awaiting_owner', '00000000-0000-4000-8000-0000000000e1', 'morning', '2026-12-18', 'Oh, water.', now() - interval '1 hour'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
   'Still thirsty.', 'en', 'awaiting_owner', null, 'morning', '2026-12-16', 'Still thirsty.', now() - interval '25 hours'),
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
   'Said it.', 'en', 'posted', null, 'daytime', '2026-12-16', 'Said it.', now() - interval '26 hours'),
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
   'Never mind.', 'en', 'kept_quiet', null, 'evening', '2026-12-16', 'Never mind.', now() - interval '27 hours'),
  ('00000000-0000-4000-8000-0000000000f5', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
   'Too slow.', 'en', 'expired', null, 'morning', '2026-12-15', 'Too slow.', now() - interval '50 hours'),
  ('00000000-0000-4000-8000-0000000000f6', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a2',
   'From the old home.', 'en', 'dropped', null, 'daytime', '2026-12-15', 'From the old home.', now() - interval '50 hours');

-- The sent line keeps the expiry it had while it waited, now past.
update public.lines set expires_at = created_at + interval '24 hours'
  where id = '00000000-0000-4000-8000-0000000000f3';

-- create-line names none of the new columns.
insert into public.lines (id, plant_id, author_id, body, locale, moderation_status, moderation_checked_at)
values
  ('00000000-0000-4000-8000-0000000000f7', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a2',
   'Hello.', 'en', 'pass', now());

select results_eq(
  $$select status, posted_at = created_at from public.lines where id = '00000000-0000-4000-8000-0000000000f7'$$,
  $$values ('posted', true)$$,
  'should_store_a_line_from_the_line_gate_as_posted'
);

select is(
  (select expires_at - created_at from public.lines where id = '00000000-0000-4000-8000-0000000000f1'),
  interval '24 hours',
  'should_expire_a_draft_24_hours_after_drafting'
);

-- One line per part of the day.
select throws_ok(
  $$insert into public.lines (plant_id, author_id, body, locale, status, daypart, spoken_date, draft_body)
    values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
            'Again.', 'en', 'awaiting_owner', 'morning', '2026-12-18', 'Again.')$$,
  '23505',
  null,
  'should_refuse_a_second_waiting_line_in_the_same_part_of_the_day'
);

select throws_ok(
  $$insert into public.lines (plant_id, author_id, body, locale, status, daypart, spoken_date)
    values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
            'Again.', 'en', 'posted', 'morning', '2026-12-18')$$,
  '23505',
  null,
  'should_refuse_a_posted_line_where_a_draft_is_waiting'
);

select lives_ok(
  $$insert into public.lines (plant_id, author_id, body, locale, status, daypart, spoken_date, draft_body)
    values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
            'Hm.', 'en', 'dropped', 'morning', '2026-12-18', 'Hm.')$$,
  'should_not_count_a_dropped_line_against_the_part_of_the_day'
);

select throws_ok(
  $$insert into public.lines (plant_id, author_id, body, locale, status, daypart, spoken_date)
    values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
            'No original.', 'en', 'awaiting_owner', 'daytime', '2026-12-18')$$,
  '23514',
  null,
  'should_refuse_a_waiting_draft_without_its_original_text'
);

select throws_ok(
  $$insert into public.lines (plant_id, author_id, body, locale, status, draft_body)
    values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1',
            'No slot.', 'en', 'awaiting_owner', 'No slot.')$$,
  '23514',
  null,
  'should_refuse_a_waiting_draft_without_a_date_and_part_of_the_day'
);

update public.lines set status = 'posted', body = 'Oh, water. Fine.'
  where id = '00000000-0000-4000-8000-0000000000f1';

select results_eq(
  $$select posted_at = now(), draft_body from public.lines where id = '00000000-0000-4000-8000-0000000000f1'$$,
  $$values (true, 'Oh, water.')$$,
  'should_record_when_a_draft_was_sent_and_keep_its_original_text'
);

update public.lines set status = 'awaiting_owner', posted_at = null
  where id = '00000000-0000-4000-8000-0000000000f1';

select lives_ok(
  $$update public.plant_events set voice_consumed = true where id = '00000000-0000-4000-8000-0000000000e1'$$,
  'should_let_the_service_role_mark_an_event_used'
);

-- The plant's owner.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);

-- f1 to f6 cover every status; f6 and f7 were written by someone else.
select set_eq(
  $$select id from public.lines where plant_id = '00000000-0000-4000-8000-0000000000c1'
    and id::text like '00000000-0000-4000-8000-0000000000f_'$$,
  array[
    '00000000-0000-4000-8000-0000000000f1'::uuid,
    '00000000-0000-4000-8000-0000000000f2'::uuid,
    '00000000-0000-4000-8000-0000000000f3'::uuid,
    '00000000-0000-4000-8000-0000000000f4'::uuid,
    '00000000-0000-4000-8000-0000000000f5'::uuid,
    '00000000-0000-4000-8000-0000000000f6'::uuid,
    '00000000-0000-4000-8000-0000000000f7'::uuid
  ],
  'should_let_an_owner_read_their_plants_lines_in_every_status'
);

select is(
  (select status from public.lines_current where id = '00000000-0000-4000-8000-0000000000f2'),
  'expired',
  'should_read_a_draft_past_its_expiry_as_expired'
);

select is(
  (select status from public.lines_current where id = '00000000-0000-4000-8000-0000000000f1'),
  'awaiting_owner',
  'should_read_a_draft_inside_24_hours_as_waiting'
);

select is(
  (select status from public.lines_current where id = '00000000-0000-4000-8000-0000000000f3'),
  'posted',
  'should_keep_a_sent_line_posted_after_its_draft_expiry'
);

select throws_ok(
  $$insert into public.lines (plant_id, author_id, body, locale)
    values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'Mine.', 'en')$$,
  '42501',
  null,
  'should_not_let_an_owner_insert_a_line'
);

select throws_ok(
  $$update public.lines set status = 'posted' where id = '00000000-0000-4000-8000-0000000000f1'$$,
  '42501',
  null,
  'should_not_let_an_owner_update_a_line'
);

select throws_ok(
  $$update public.lines_current set body = 'Mine.' where id = '00000000-0000-4000-8000-0000000000f1'$$,
  '42501',
  null,
  'should_not_let_an_owner_update_a_line_through_the_read_view'
);

select throws_ok(
  $$update public.plant_events set voice_consumed = false where id = '00000000-0000-4000-8000-0000000000e1'$$,
  '42501',
  null,
  'should_not_let_an_owner_update_an_event'
);

select throws_ok(
  $$delete from public.plant_events where id = '00000000-0000-4000-8000-0000000000e1'$$,
  '42501',
  null,
  'should_not_let_an_owner_delete_an_event'
);

select throws_ok(
  $$insert into public.plant_events (plant_id, type, voice_consumed)
    values ('00000000-0000-4000-8000-0000000000c1', 'watered', true)$$,
  '42501',
  null,
  'should_not_let_an_owner_log_an_event_already_marked_used'
);

select lives_ok(
  $$insert into public.plant_events (plant_id, type)
    values ('00000000-0000-4000-8000-0000000000c1', 'repotted')$$,
  'should_still_let_an_owner_log_an_event'
);

-- The previous writer of two of Mochi's lines, who does not own Mochi.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a2", "role": "authenticated"}', true);

select results_eq(
  $$select id from public.lines$$,
  $$values ('00000000-0000-4000-8000-0000000000f7'::uuid)$$,
  'should_show_a_non_owner_no_drafts_even_ones_they_wrote'
);

select results_eq(
  $$select id from public.lines_current$$,
  $$values ('00000000-0000-4000-8000-0000000000f7'::uuid)$$,
  'should_apply_the_same_read_rules_to_the_read_view'
);

reset role;
set local role anon;

select throws_ok(
  $$select * from public.lines_current$$,
  '42501',
  null,
  'should_not_let_a_visitor_read_lines'
);

reset role;

select * from finish();
rollback;
