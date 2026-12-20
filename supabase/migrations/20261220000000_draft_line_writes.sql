-- Server-only writes behind the draft-line function
-- (vault/features/plant-voice.md, "Making a draft").

-- Drafting calls per plant per day. Lines alone cannot count them: a retried or
-- dropped draft spends calls that leave no line. The day is UTC so that an owner
-- cannot start a new one by changing their time zone.
create table public.draft_calls (
  plant_id uuid not null references public.plants (id) on delete cascade,
  day date not null,
  calls int not null,
  primary key (plant_id, day)
);

alter table public.draft_calls enable row level security;
revoke all on public.draft_calls from anon, authenticated;
grant select, insert, update, delete on public.draft_calls to service_role;

-- One statement, so two requests at once cannot both take the last call.
create function public.claim_draft_call(p_plant_id uuid)
returns boolean
language sql
volatile
set search_path = ''
as $$
  with claimed as (
    insert into public.draft_calls as counted (plant_id, day, calls)
    values (p_plant_id, (now() at time zone 'utc')::date, 1)
    on conflict (plant_id, day) do update set calls = counted.calls + 1
      where counted.calls < 6
    returning 1
  )
  select exists (select 1 from claimed);
$$;

-- Saves a checked or dropped draft and marks its event used, together or not at
-- all. Null when the event was already used or the part of the day was taken.
create function public.save_draft_line(
  p_event_id uuid,
  p_author_id uuid,
  p_body text,
  p_locale text,
  p_daypart text,
  p_spoken_date date,
  p_status text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  event_plant_id uuid;
  line_id uuid;
  passed boolean := p_status = 'awaiting_owner';
begin
  update public.plant_events set voice_consumed = true
    where id = p_event_id and not voice_consumed
    returning plant_id into event_plant_id;
  if event_plant_id is null then
    return null;
  end if;

  insert into public.lines
    (plant_id, author_id, body, locale, status, event_id, daypart, spoken_date, draft_body,
     moderation_status, moderation_checked_at)
  values
    (event_plant_id, p_author_id, p_body, p_locale, p_status, p_event_id, p_daypart, p_spoken_date,
     case when passed then p_body end, case when passed then 'pass' else 'fail' end, now())
  returning id into line_id;
  return line_id;
exception
  -- The block's rollback also leaves the event unused.
  when unique_violation then
    return null;
end;
$$;

revoke execute on function public.claim_draft_call(uuid) from public, anon, authenticated;
revoke execute on function public.save_draft_line(uuid, uuid, text, text, text, date, text) from public, anon, authenticated;
grant execute on function public.claim_draft_call(uuid) to service_role;
grant execute on function public.save_draft_line(uuid, uuid, text, text, text, date, text) to service_role;
