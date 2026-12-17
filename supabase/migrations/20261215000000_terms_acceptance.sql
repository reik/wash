-- Terms acceptance (vault/features/sign-up.md).
-- The app sends the terms version it showed in the sign-up metadata. A trigger
-- on auth.users copies it into this table with the server clock, and refuses
-- an account that sends none. People can read their own record but never
-- change it; only the service role can.
--
-- Accounts made through the admin API (the dev seed loader) must send a
-- terms_version too, because the trigger cannot tell them apart.

create table public.terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  version text not null check (length(version) between 1 and 64),
  accepted_at timestamptz not null default now(),
  unique (user_id, version)
);

alter table public.terms_acceptances enable row level security;

create policy terms_acceptances_owner_select on public.terms_acceptances
  for select to authenticated
  using (user_id = auth.uid());

-- New public tables grant everything to the API roles by default; take it back.
revoke all on public.terms_acceptances from anon, authenticated;
grant select on public.terms_acceptances to authenticated;
grant select, insert, update, delete on public.terms_acceptances to service_role;

create function public.record_terms_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  accepted_version text := btrim(new.raw_user_meta_data ->> 'terms_version');
begin
  if accepted_version is null or accepted_version = '' or length(accepted_version) > 64 then
    raise exception 'terms_not_accepted';
  end if;

  insert into public.terms_acceptances (user_id, version)
  values (new.id, accepted_version);

  return new;
end;
$$;

revoke execute on function public.record_terms_acceptance() from public, anon, authenticated;

create trigger record_terms_acceptance
  after insert on auth.users
  for each row execute function public.record_terms_acceptance();
