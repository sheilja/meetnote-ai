-- ============================================================
-- MeetNote AI — AI notes: summary, key points, decisions, actions
-- Run once in Supabase → SQL Editor → New query → paste → Run
-- ============================================================

-- One row per meeting: regenerating REPLACES the old notes
create table public.meeting_notes (
  -- Primary key = max one row per meeting (the app's upsert relies on it).
  -- Delete a meeting → its notes are deleted automatically.
  meeting_id   uuid primary key
               references public.meetings (id) on delete cascade,

  summary      text not null,
  key_points   jsonb not null default '[]'::jsonb, -- ["...", "..."]
  decisions    jsonb not null default '[]'::jsonb, -- ["...", "..."]
  action_items jsonb not null default '[]'::jsonb, -- [{ "task": "...", "owner": "Ali" | null }]

  model        text not null,                      -- which AI model wrote them
  created_at   timestamptz not null default now()
);


-- RLS: you can touch the notes if you own the meeting they belong to
alter table public.meeting_notes enable row level security;

create policy "Owners can manage their meeting notes"
  on public.meeting_notes for all
  to authenticated
  using (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_id
        and m.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.meetings m
      where m.id = meeting_id
        and m.user_id = (select auth.uid())
    )
  );

-- Signed-in users may use the table; RLS still limits them to their own rows.
-- Deliberately NO grant to 'anon'.
grant select, insert, update, delete
  on public.meeting_notes
  to authenticated;
