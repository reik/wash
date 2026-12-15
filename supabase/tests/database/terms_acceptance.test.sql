-- Terms acceptance (vault/features/sign-up.md).
-- Run with `supabase test db`. pgTAP runs inside a transaction that is rolled
-- back, so nothing is left in the database.

begin;
create extension if not exists pgtap with schema extensions;

select plan(13);

select has_table('public', 'terms_acceptances', 'should_have_a_terms_acceptances_table');

-- Sign-up: the server writes the record from the version the app sent.
insert into auth.users (id, email, raw_user_meta_data)
values (
  '00000000-0000-4000-8000-0000000000a1',
  'ann@example.test',
  '{"terms_version": "v1", "terms_accepted_at": "2000-01-01T00:00:00Z"}'
);

select is(
  (select version from public.terms_acceptances where user_id = '00000000-0000-4000-8000-0000000000a1'),
  'v1',
  'should_record_the_terms_version_when_an_account_is_created'
);

select is(
  (select accepted_at from public.terms_acceptances where user_id = '00000000-0000-4000-8000-0000000000a1'),
  now(),
  'should_use_the_server_clock_not_the_time_the_app_sent'
);

select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data)
    values ('00000000-0000-4000-8000-0000000000b1', 'no-terms@example.test', '{}')$$,
  'P0001',
  'terms_not_accepted',
  'should_reject_an_account_with_no_terms_version'
);

select throws_ok(
  $$insert into auth.users (id, email, raw_user_meta_data)
    values ('00000000-0000-4000-8000-0000000000b2', 'blank@example.test', '{"terms_version": "  "}')$$,
  'P0001',
  'terms_not_accepted',
  'should_reject_a_blank_terms_version'
);

select throws_ok(
  format(
    $$insert into auth.users (id, email, raw_user_meta_data)
      values ('00000000-0000-4000-8000-0000000000b3', 'long@example.test', '{"terms_version": "%s"}')$$,
    repeat('x', 65)
  ),
  'P0001',
  'terms_not_accepted',
  'should_reject_a_terms_version_longer_than_64_characters'
);

select is(
  (select count(*) from auth.users where id in (
    '00000000-0000-4000-8000-0000000000b1',
    '00000000-0000-4000-8000-0000000000b2',
    '00000000-0000-4000-8000-0000000000b3'
  )),
  0::bigint,
  'should_not_create_the_account_when_the_terms_are_rejected'
);

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-0000000000a2', 'bo@example.test', '{"terms_version": "v1"}');

-- Access: a person reads only their own record and can never change it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}', true);

select is(
  (select count(*) from public.terms_acceptances),
  1::bigint,
  'should_let_a_person_read_only_their_own_acceptance'
);

select throws_ok(
  $$insert into public.terms_acceptances (user_id, version) values ('00000000-0000-4000-8000-0000000000a1', 'v2')$$,
  '42501',
  null,
  'should_not_let_a_person_add_an_acceptance'
);

select throws_ok(
  $$update public.terms_acceptances set version = 'v9'$$,
  '42501',
  null,
  'should_not_let_a_person_edit_an_acceptance'
);

select throws_ok(
  $$delete from public.terms_acceptances$$,
  '42501',
  null,
  'should_not_let_a_person_delete_an_acceptance'
);

reset role;
set local role anon;

select throws_ok(
  $$select * from public.terms_acceptances$$,
  '42501',
  null,
  'should_not_let_a_visitor_read_acceptances'
);

reset role;

-- Deleting the account removes its record.
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a2';

select is(
  (select count(*) from public.terms_acceptances where user_id = '00000000-0000-4000-8000-0000000000a2'),
  0::bigint,
  'should_remove_the_acceptance_when_the_account_is_deleted'
);

select * from finish();
rollback;
