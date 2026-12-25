import { google } from '@ai-sdk/google'
import { generateText, Output } from 'ai'
import { z } from 'zod'
import { enforceDailyLimit } from './_lib/enforceDailyLimit'
import { requireUser } from './_lib/requireUser'
import { meetingNotesSchema } from '../src/features/meetings/lib/meetingNotesSchema'

const MODEL = 'gemini-3.5-flash-lite'

// What the browser must send us.
const requestSchema = z.object({
    transcript: z.string().trim().min(1).max(100_000),
})

const SYSTEM_PROMPT = `You write clear meeting notes from a transcript.
Only use what is actually said in the transcript. Never invent people, decisions or tasks.
If something is unclear, leave it out.
Use the speaker names exactly as they appear in the transcript.`

export async function POST(request: Request) {
    const denied = await requireUser(request)
    if (denied) return denied

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
        return Response.json(
            { error: 'GOOGLE_GENERATIVE_AI_API_KEY is not set' },
            { status: 500 },
        )
    }

    const body = requestSchema.safeParse(await request.json().catch(() => null))
    if (!body.success) {
        return Response.json(
            { error: 'Send { transcript } as a non-empty string.' },
            { status: 400 },
        )
    }

    // After validation, so a bad request doesn't use up the allowance
    const overLimit = await enforceDailyLimit(request, 'notes')
    if (overLimit) return overLimit

    try {
        const { output } = await generateText({
            model: google(MODEL),
            system: SYSTEM_PROMPT,
            prompt: `Transcript:\n${body.data.transcript}`,
            output: Output.object({ schema: meetingNotesSchema }),
            abortSignal: AbortSignal.timeout(45_000),
        })

        return Response.json({ notes: output, model: MODEL })
    } catch (error) {
        console.error('Generating meeting notes failed:', error)
        return Response.json(
            { error: 'Could not generate meeting notes.' },
            { status: 502 },
        )
    }
}