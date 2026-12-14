import { z } from "zod";

export const createJournalEntrySchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Write something first")
    .max(20000, "Keep an entry under 20,000 characters"),
  occurredAt: z.string().datetime().optional(),
  mood: z.string().trim().max(50).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

export const updateJournalEntrySchema = createJournalEntrySchema.partial();

export type CreateJournalEntryValues = z.infer<
  typeof createJournalEntrySchema
>;
export type UpdateJournalEntryValues = z.infer<
  typeof updateJournalEntrySchema
>;
