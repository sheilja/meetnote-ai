import { enforceDailyLimit } from './_lib/enforceDailyLimit'
import { requireUser } from './_lib/requireUser'

// Runs on the server only. Exchanges the secret API key for a 30-second token.
export async function POST(request: Request) {
  const denied = await requireUser(request)
  if (denied) return denied

  const apiKey = process.env.DEEPGRAM_API_KEY

  if (!apiKey) {
    return Response.json(
      { error: 'DEEPGRAM_API_KEY is not set' },
      { status: 500 },
    )
  }

  const overLimit = await enforceDailyLimit(request, 'transcription')
  if (overLimit) return overLimit

  const response = await fetch('https://api.deepgram.com/v1/auth/grant', {
    method: 'POST',
    headers: {
      Authorization: `Token ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ttl_seconds: 30 }),
  })

  if (!response.ok) {
    return Response.json(
      { error: 'Failed to create a Deepgram token' },
      { status: 502 },
    )
  }

  const data = (await response.json()) as {
    access_token: string
    expires_in: number
  }

  return Response.json({
    access_token: data.access_token,
    expires_in: data.expires_in,
  })
}