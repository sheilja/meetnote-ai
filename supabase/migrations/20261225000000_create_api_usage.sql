-- ============================================================
-- MeetNote AI — daily limits for the paid APIs (Deepgram, Gemini)
-- Run once in Supabase → SQL Editor → New query → paste → Run
-- ============================================================

-- One counter per user, per day (UTC), per feature
create table public.api_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  feature text not null,
  count   integer not null default 1,

  primary key (user_id, day, feature)
);

-- RLS on, NO policies and NO grants: users can't read or reset their counter.
-- Only the function below can touch this table.
alter table public.api_usage enable row level security;
revoke all on public.api_usage from anon, authenticated;


-- Counts one use. Returns true if allowed, false if today's limit is reached.
-- "security definer" = runs with the owner's rights, so it can write the table.
create function public.consume_api_quota(p_feature text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_limit integer;
begin
  if v_user is null then
    raise exception 'Not signed in';
  end if;

  -- The limits live here, so the browser can't choose its own.
  v_limit := case p_feature
    when 'transcription' then 10
    when 'notes'         then 20
  end;

  if v_limit is null then
    raise exception 'Unknown feature: %', p_feature;
  end if;

  -- One atomic statement: parallel requests can't slip past the limit.
  insert into public.api_usage as u (user_id, day, feature)
  values (v_user, (now() at time zone 'utc')::date, p_feature)
  on conflict (user_id, day, feature)
  do update set count = u.count + 1 where u.count < v_limit;

  -- No row inserted or updated → the limit was already reached
  return found;
end;
$$;

-- Functions are callable by everyone by default → signed-in users only
revoke execute on function public.consume_api_quota(text) from public, anon;
grant execute on function public.consume_api_quota(text) to authenticated;
