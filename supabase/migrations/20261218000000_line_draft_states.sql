-- Draft lifecycle for plant lines (vault/features/plant-voice.md, "Draft states").
-- The AI drafts, the owner decides. Edge Functions make every write with the
-- service role; clients only read.

-- The default is 'posted' because the line gate (create-line) saves lines that
-- are already sent and names none of these columns. A draft states its status.
alter table public.lines
  add column status text not null default 'posted'
    check (status in ('awaiting_owner', 'posted', 'kept_quiet', 'expired', 'dropped')),
  add column event_id uuid references public.plant_events (id),
  add column daypart text check (daypart in ('morning', 'daytime', 'evening')),
  -- The date in the owner's time zone, not the server's.
  add column spoken_date date,
  -- The AI's text as drafted; body carries the owner's edit.
  add column draft_body text check (char_length(draft_body) between 1 and 280),
  add column posted_at timestamptz,
  add column expires_at timestamptz;

update public.lines set posted_at = created_at;

-- Without a date and part of the day a waiting draft would escape the index below.
alter table public.lines add constraint lines_waiting_draft_complete check (
  status <> 'awaiting_owner'
  or (daypart is not null and spoken_date is not null and draft_body is not null and expires_at is not null)
);

-- One waiting or sent line per plant per part of the day, so at most 3 a day.
-- Lines from the line gate carry no part of the day and are not counted.
create unique index lines_one_per_daypart on public.lines (plant_id, spoken_date, daypart)
  where status in ('awaiting_owner', 'posted');

create function public.set_line_times()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'awaiting_owner' and new.expires_at is null then
    new.expires_at := new.created_at + interval '24 hours';
  end if;
  if new.status = 'posted' and new.posted_at is null then
    new.posted_at := case when tg_op = 'INSERT' then new.created_at else now() end;
  end if;
  return new;
end;
$$;

create trigger lines_set_times
  before insert or update on public.lines
  for each row execute function public.set_line_times();

-- The plant's current owner reads every status. An author who no longer owns
-- the plant keeps only what was sent.
drop policy lines_author_select on public.lines;

create policy lines_owner_select on public.lines
  for select to authenticated
  using (public.owns_plant(plant_id));

create policy lines_author_posted_select on public.lines
  for select to authenticated
  using (author_id = auth.uid() and status = 'posted');

-- Read lines here, not from the table: a draft past its expiry reads as
-- expired, so no scheduler has to rewrite it. security_invoker keeps the
-- table's row-level security in force.
create view public.lines_current
with (security_invoker = true)
as
select
  id,
  plant_id,
  author_id,
  body,
  locale,
  moderation_status,
  moderation_checked_at,
  created_at,
  case
    when status = 'awaiting_owner' and expires_at <= now() then 'expired'
    else status
  end as status,
  event_id,
  daypart,
  spoken_date,
  draft_body,
  posted_at,
  expires_at
from public.lines;

revoke all on public.lines_current from anon, authenticated;
grant select on public.lines_current to authenticated, service_role;

-- The voice pipeline marks an event used. Dropping the old check would also let
-- an owner log an event already marked, so the insert policy now refuses that.
alter table public.plant_events drop constraint plant_events_voice_consumed_check;

alter policy plant_events_owner_insert on public.plant_events
  with check (public.owns_plant(plant_id) and source = 'owner_log' and not voice_consumed);
