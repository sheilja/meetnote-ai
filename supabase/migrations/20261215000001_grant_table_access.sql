-- ============================================================
-- MeetNote AI — Phase 3: let signed-in users USE the tables
-- Run once in Supabase → SQL Editor → New query → paste → Run
--
-- Two separate locks in Postgres:
--   1) GRANT  → may this ROLE use this TABLE at all?   (this file)
--   2) RLS    → which ROWS may this USER touch?         (policies)
-- GRANT opens the building door; RLS still decides which flat you enter.
-- ============================================================

-- Signed-in users (our anonymous users are 'authenticated' too).
-- RLS policies still limit them to THEIR OWN rows.
grant select, insert, update, delete
  on public.meetings,
     public.transcript_segments,
     public.meeting_speakers
  to authenticated;

-- Deliberately NO grant to 'anon' (not signed in at all):
-- without a session, the tables are completely unreachable.
