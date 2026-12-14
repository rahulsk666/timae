import type {
  CreateJournalEntryInput,
  JournalEntry,
  UpdateJournalEntryInput,
} from "../schema/journal.types";

export type JournalRepository = {
  listRecent(
    cloudUserId: string | null,
    limit?: number,
  ): Promise<JournalEntry[]>;
  listForDay(
    cloudUserId: string | null,
    startIso: string,
    endIso: string,
  ): Promise<JournalEntry[]>;
  create(
    cloudUserId: string | null,
    input: CreateJournalEntryInput,
  ): Promise<JournalEntry>;
  update(
    id: string,
    input: UpdateJournalEntryInput,
  ): Promise<JournalEntry | null>;
  remove(id: string): Promise<void>;
};
