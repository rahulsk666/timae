import { journalLocalRepository } from "./journal.local.repository";
import type { JournalRepository } from "./journal.interface";

export const journalRepository: JournalRepository = journalLocalRepository;
