import type { SyncRecord } from "@/db/types";

export type JournalEntry = SyncRecord & {
  content: string;
  /** UTC ISO timestamp of when the entry was written. */
  occurredAt: string;
  mood: string | null;
  tags: string[];
};

export type CreateJournalEntryInput = {
  content: string;
  occurredAt?: string;
  mood?: string | null;
  tags?: string[];
};

export type UpdateJournalEntryInput = Partial<
  Pick<JournalEntry, "content" | "occurredAt" | "mood" | "tags">
>;
