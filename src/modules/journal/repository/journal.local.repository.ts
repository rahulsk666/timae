import { getDatabase } from "@/db";
import { createId } from "@/lib/id";
import { enqueueMutation } from "@/sync";

import type {
  JournalEntry,
  UpdateJournalEntryInput,
} from "../schema/journal.types";
import type { JournalRepository } from "./journal.interface";

type JournalRow = {
  id: string;
  content: string;
  occurred_at: string;
  mood: string | null;
  tags: string;
  cloud_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function parseTags(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);

    return Array.isArray(parsed)
      ? parsed.filter((tag): tag is string => typeof tag === "string")
      : [];
  } catch {
    return [];
  }
}

function mapJournalEntry(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    content: row.content,
    occurredAt: row.occurred_at,
    mood: row.mood,
    tags: parseTags(row.tags),
    cloudUserId: row.cloud_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

async function findById(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<JournalRow>(
    "SELECT * FROM journal_entries WHERE id = ? AND deleted_at IS NULL",
    id,
  );

  return row ? mapJournalEntry(row) : null;
}

export const journalLocalRepository: JournalRepository = {
  async listRecent(cloudUserId, limit = 50) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<JournalRow>(
      `SELECT * FROM journal_entries
       WHERE deleted_at IS NULL
         AND cloud_user_id IS ?
       ORDER BY occurred_at DESC
       LIMIT ?`,
      cloudUserId,
      limit,
    );

    return rows.map(mapJournalEntry);
  },

  async listForDay(cloudUserId, startIso, endIso) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<JournalRow>(
      `SELECT * FROM journal_entries
       WHERE deleted_at IS NULL
         AND cloud_user_id IS ?
         AND occurred_at >= ?
         AND occurred_at <= ?
       ORDER BY occurred_at ASC`,
      cloudUserId,
      startIso,
      endIso,
    );

    return rows.map(mapJournalEntry);
  },

  async create(cloudUserId, input) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const id = createId();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO journal_entries
           (id, content, occurred_at, mood, tags,
            cloud_user_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        input.content.trim(),
        input.occurredAt ?? now,
        input.mood ?? null,
        JSON.stringify(input.tags ?? []),
        cloudUserId,
        now,
        now,
      );

      await enqueueMutation(db, {
        entity: "journal_entries",
        entityId: id,
        operation: "upsert",
        cloudUserId,
      });
    });

    const created = await findById(id);

    if (!created) {
      throw new Error("Journal entry was not saved");
    }

    return created;
  },

  async update(id, input: UpdateJournalEntryInput) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const fields: string[] = [];
    const values: (string | null)[] = [];

    if (input.content !== undefined) {
      fields.push("content = ?");
      values.push(input.content.trim());
    }

    if (input.occurredAt !== undefined) {
      fields.push("occurred_at = ?");
      values.push(input.occurredAt);
    }

    if (input.mood !== undefined) {
      fields.push("mood = ?");
      values.push(input.mood);
    }

    if (input.tags !== undefined) {
      fields.push("tags = ?");
      values.push(JSON.stringify(input.tags));
    }

    if (fields.length === 0) {
      return findById(id);
    }

    const row = await db.getFirstAsync<{ cloud_user_id: string | null }>(
      "SELECT cloud_user_id FROM journal_entries WHERE id = ? AND deleted_at IS NULL",
      id,
    );

    if (!row) {
      return null;
    }

    fields.push("updated_at = ?");
    values.push(now);

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE journal_entries SET ${fields.join(", ")} WHERE id = ?`,
        ...values,
        id,
      );

      await enqueueMutation(db, {
        entity: "journal_entries",
        entityId: id,
        operation: "upsert",
        cloudUserId: row.cloud_user_id,
      });
    });

    return findById(id);
  },

  async remove(id) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const row = await db.getFirstAsync<{ cloud_user_id: string | null }>(
      "SELECT cloud_user_id FROM journal_entries WHERE id = ? AND deleted_at IS NULL",
      id,
    );

    if (!row) {
      return;
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        "UPDATE journal_entries SET deleted_at = ?, updated_at = ? WHERE id = ?",
        now,
        now,
        id,
      );

      await enqueueMutation(db, {
        entity: "journal_entries",
        entityId: id,
        operation: "delete",
        cloudUserId: row.cloud_user_id,
      });
    });
  },
};
