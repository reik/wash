-- Reading stored photos (vault/features/photo-upload.md).
-- Run with `supabase test db`. pgTAP runs inside a transaction that is rolled
-- back, so nothing is left in the database.

begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'plant_photos_owner_read'
  ),
  'should_have_a_read_policy_for_plant_owners_on_stored_photos'
);

-- Two owners, each with a plant.
insert into auth.users (id, email, raw_user_meta_data)
values
  ('00000000-0000-4000-8000-0000000000a1', 'ann@example.test', '{"terms_version": "v1"}'),
  ('00000000-0000-4000-8000-0000000000a2', 'bo@example.test', '{"terms_version": "v1"}');

insert into public.profiles (id, nickname, locale, tz, tz_band)
values
  ('00000000-0000-4000-8000-0000000000a1', 'Ann', 'en', 'UTC', 'emea'),
  ('00000000-0000-4000-8000-0000000000a2', 'Bo', 'en', 'UTC', 'emea');

insert into public.plants (id, owner_id, name, stage, city, country_code, tz_band, climate_class, short_code)
values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'Fern', 'growing', 'Oslo', 'NO', 'emea', 'cold', 'photoread1'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a2', 'Cactus', 'growing', 'Oslo', 'NO', 'emea', 'arid', 'photoread2');

-- Photos: Ann has one that passed and one still pending; Bo has one that passed.
insert into public.photos (id, plant_id, uploader_id, moderation_status, storage_path)
values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'pass', '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000d1.jpg'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000a1', 'pending', '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000d2.jpg'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000a2', 'pass', '00000000-0000-4000-8000-0000000000c2/00000000-0000-4000-8000-0000000000d3.jpg');

-- Stored objects: the three above, plus one with no photo row (an orphan).
insert into storage.objects (bucket_id, name)
values
  ('plant-photos', '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000d1.jpg'),
  ('plant-photos', '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000d2.jpg'),
  ('plant-photos', '00000000-0000-4000-8000-0000000000c2/00000000-0000-4000-8000-0000000000d3.jpg'),
  ('plant-photos', '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000e1.jpg');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);

select is(
  (select count(*) from storage.objects
    where name = '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000d1.jpg'),
  1::bigint,
  'should_let_an_owner_read_a_passed_photo_of_their_plant'
);

select is(
  (select count(*) from storage.objects
    where name = '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000d2.jpg'),
  0::bigint,
  'should_not_let_an_owner_read_a_photo_that_has_not_passed'
);

select is(
  (select count(*) from storage.objects
    where name = '00000000-0000-4000-8000-0000000000c2/00000000-0000-4000-8000-0000000000d3.jpg'),
  0::bigint,
  'should_not_let_an_owner_read_a_photo_of_someone_elses_plant'
);

select is(
  (select count(*) from storage.objects
    where name = '00000000-0000-4000-8000-0000000000c1/00000000-0000-4000-8000-0000000000e1.jpg'),
  0::bigint,
  'should_not_let_an_owner_read_an_object_with_no_photo_row'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('plant-photos', '00000000-0000-4000-8000-0000000000c1/direct-upload.jpg')$$,
  '42501',
  null,
  'should_not_let_an_owner_upload_straight_to_the_bucket'
);

reset role;
set local role anon;

select is(
  (select count(*) from storage.objects where bucket_id = 'plant-photos'),
  0::bigint,
  'should_not_let_a_visitor_read_any_stored_photo'
);

reset role;

select * from finish();
rollback;
