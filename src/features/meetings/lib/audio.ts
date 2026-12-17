// 'audio/webm;codecs=opus' → 'audio/webm'
// Storage and file names only care about the main type, not the codec details.
export function getBaseMimeType(mimeType: string) {
  return mimeType.split(';')[0].trim() || 'audio/webm'
}

// 'audio/webm' → 'webm', 'audio/mp4' → 'm4a' (Safari), 'audio/ogg' → 'ogg'
// .m4a (not .mp4) is the usual extension for audio-only MP4 files.
export function getAudioExtension(mimeType: string) {
  if (mimeType.startsWith('audio/mp4')) return 'm4a'
  if (mimeType.startsWith('audio/ogg')) return 'ogg'
  return 'webm'
}
