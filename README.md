# MeetNote AI

A full-stack AI meeting assistant. Record a conversation in the browser, watch
the transcript appear live, and turn it into structured notes in one click.

<!-- Add your links, then move these two lines out of this comment:
**[Live demo](YOUR_LINK)**
![MeetNote AI screenshot](YOUR_SCREENSHOT)
-->

## Features

- **Live transcription** with automatic speaker detection
- **AI notes:** summary, key points, decisions, and action items with owners
- **Synced playback:** the transcript follows the audio, and clicking a line jumps to it
- **Editable speaker names** that update instantly
- **Private recordings:** users can access only their own meetings

## Engineering highlights

- **Secure API access:** secret keys stay on the server, and the browser gets a
  Deepgram token that expires in 30 seconds
- **Database-level security:** Postgres row-level security on meetings and
  transcripts, with signed URLs for audio
- **Reliable AI output:** Gemini responses are validated against a Zod schema,
  and the prompt tells the model not to invent people, decisions or tasks
- **Responsive UI:** optimistic updates with TanStack Query, plus loading, error
  and empty states
- **Browser media fix:** works around missing duration data in `MediaRecorder`
  files so the audio progress bar works correctly

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand |
| Backend | Vercel Functions, Supabase (Postgres, Auth, Storage) |
| AI | Deepgram, Google Gemini, Vercel AI SDK, Zod |
