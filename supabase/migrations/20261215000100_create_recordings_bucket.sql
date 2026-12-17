-- ============================================================
-- MeetNote AI — Phase 3: Storage bucket for meeting audio
-- Run once in Supabase → SQL Editor → New query → paste → Run
-- ============================================================

-- A PRIVATE bucket: files have NO public link. The app asks for a
-- short-lived "signed URL" to play a file (Step 7).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recordings',
  'recordings',
  false,                -- private (meeting audio must never be public)
  52428800,             -- 50 MB max per file (~ several hours of Opus audio)
  array['audio/*']      -- only audio files (webm, mp4/m4a, ogg...)
);


-- ------------------------------------------------------------
-- Storage RLS — same idea as the tables: owner only.
-- Files live at:  recordings/<user_id>/<meeting_id>.<ext>
-- storage.foldername(name) splits the path into folders:
--   'a1b2/m-123.webm'  →  {'a1b2'}   → [1] = 'a1b2' = the owner
-- ------------------------------------------------------------

-- Upload: only into YOUR OWN folder
create policy "Owners can upload their recordings"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Read / download / create signed URL: only YOUR OWN files
create policy "Owners can read their recordings"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Delete: only YOUR OWN files (used when a meeting is deleted)
create policy "Owners can delete their recordings"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
