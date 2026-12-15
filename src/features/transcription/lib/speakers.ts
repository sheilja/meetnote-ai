const SPEAKER_COLORS = [
  { text: 'text-violet-700', chip: 'bg-violet-100 text-violet-700' },
  { text: 'text-sky-700', chip: 'bg-sky-100 text-sky-700' },
  { text: 'text-emerald-700', chip: 'bg-emerald-100 text-emerald-700' },
  { text: 'text-amber-700', chip: 'bg-amber-100 text-amber-700' },
  { text: 'text-rose-700', chip: 'bg-rose-100 text-rose-700' },
] as const

export function getSpeakerColor(speaker: number) {
  return SPEAKER_COLORS[speaker % SPEAKER_COLORS.length]
}

// Deepgram's speaker 0 is shown as "Speaker 1" until the user renames it.
export function getSpeakerName(
  speaker: number,
  names: Record<number, string>,
) {
  return names[speaker] ?? `Speaker ${speaker + 1}`
}