import { z } from 'zod'

export const meetingNotesSchema = z.object({
  summary: z
    .string()
    .describe('A short overview of the meeting in 2-4 sentences.'),
  keyPoints: z
    .array(z.string())
    .describe('The main topics or ideas discussed.'),
  decisions: z
    .array(z.string())
    .describe('Things the group clearly agreed on. Empty if none.'),
  actionItems: z
    .array(
      z.object({
        task: z.string().describe('What needs to be done.'),
        owner: z
          .string()
          .nullable()
          .describe('Name of the person responsible, or null if not clear.'),
      }),
    )
    .describe('Follow-up tasks mentioned in the meeting. Empty if none.'),
})

export type MeetingNotes = z.infer<typeof meetingNotesSchema>