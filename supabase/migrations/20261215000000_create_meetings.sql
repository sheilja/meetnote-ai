-- ============================================================
-- MeetNote AI — Phase 3: meetings, transcript, speaker names
-- Run once in Supabase → SQL Editor → New query → paste → Run
-- ============================================================


-- ------------------------------------------------------------
-- 1) MEETINGS — one row per recording
-- ------------------------------------------------------------
create table public.meetings (
  id               uuid primary key default gen_random_uuid(),

  -- WHO owns it. default auth.uid() = "the user making this request",
  -- so the app never has to send it (and can't fake someone else's).
  user_id          uuid not null default auth.uid()
                   references auth.users (id) on delete cascade,

  title            text not null check (char_length(title) between 1 and 200),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),

  -- Where the audio file lives in Storage, e.g. "<user_id>/<meeting_id>.webm"
  audio_path       text,
  audio_mime_type  text,

  -- 'processing' is ready for Phase 4 (AI summary being generated)
  status           text not null default 'completed'
                   check (status in ('processing', 'completed', 'failed')),

  created_at       timestamptz not null default now()
);

-- "All Recordings" = my meetings, newest first → index exactly that
create index meetings_user_id_created_at_idx
  on public.meetings (user_id, created_at desc);


-- ------------------------------------------------------------
-- 2) TRANSCRIPT_SEGMENTS — the lines of each meeting
-- ------------------------------------------------------------
create table public.transcript_segments (
  id            uuid primary key default gen_random_uuid(),

  -- Delete a meeting → its lines are deleted automatically
  meeting_id    uuid not null
                references public.meetings (id) on delete cascade,

  position      integer not null,          -- order of the line: 0, 1, 2...
  speaker       integer not null,          -- Deepgram's 0, 1, 2 (raw data)
  start_seconds double precision not null, -- for click-to-seek (Phase 5)
  end_seconds   double precision not null,
  text          text not null,
  words         jsonb not null default '[]'::jsonb, -- word timings (Phase 5)

  -- No two lines in the same place. Also gives a fast index on meeting_id.
  unique (meeting_id, position)
);


-- ------------------------------------------------------------
-- 3) MEETING_SPEAKERS — custom names: speaker 0 = "Sheilja"
-- ------------------------------------------------------------
create table public.meeting_speakers (
  meeting_id   uuid not null
               references public.meetings (id) on delete cascade,
  speaker      integer not null,
  display_name text not null check (char_length(display_name) between 1 and 80),

  -- One name per speaker per meeting (renaming = update this row)
  primary key (meeting_id, speaker)
);


-- ============================================================
-- ROW LEVEL SECURITY — the "locks on each flat"
-- With RLS on and NO policy, nobody can read anything.
-- Each policy below opens exactly one door, only for the owner.
-- ============================================================
alter table public.meetings            enable row level security;
alter table public.transcript_segments enable row level security;
alter table public.meeting_speakers    enable row level security;


-- MEETINGS: owner only, one policy per action.
-- (select auth.uid()) instead of auth.uid(): Postgres evaluates it ONCE
-- per query instead of once per row → much faster on big tables.

create policy "Owners can view their meetings"
  on public.meetings for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Owners can create their meetings"
  on public.meetings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Owners can update their meetings"
  on public.meetings for update
  to authenticated
  using ((select auth.uid()) = user_id)        -- which rows you may touch
  with check ((select auth.uid()) = user_id);  -- what they may become

create policy "Owners can delete their meetings"
  on public.meetings for delete
  to authenticated
  using ((select auth.uid()) = user_id);


-- CHILD TABLES: no user_id column of their own.
-- Rule: "you can touch this row if you own the meeting it belongs to".

create policy "Owners can manage their transcript lines"
  on public.transcript_segments for all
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

create policy "Owners can manage their speaker names"
  on public.meeting_speakers for all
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
