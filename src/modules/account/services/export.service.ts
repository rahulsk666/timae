import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase } from "@/db";
import { appCopy } from "@/lib/appcopy";

/** Bump when the exported shape changes in a breaking way. */
const EXPORT_VERSION = 1;

function readRows(db: SQLiteDatabase, sql: string, userId: string) {
  return db.getAllAsync<Record<string, unknown>>(sql, userId);
}

/** `tags` is stored as a JSON string in SQLite; export it as an array. */
function parseTags(value: unknown) {
  if (typeof value !== "string") {
    return [];
  }

  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

/**
 * Writes a JSON snapshot of the account's local rows to the cache
 * directory and opens the share sheet. Works in both data modes: the
 * local store is the source, whether or not it syncs.
 */
export async function exportAccountData(userId: string) {
  const db = await getDatabase();

  const [todos, journal, events] = await Promise.all([
    readRows(
      db,
      `SELECT * FROM todos
       WHERE cloud_user_id = ? AND deleted_at IS NULL
       ORDER BY created_at`,
      userId,
    ),
    readRows(
      db,
      `SELECT * FROM journal_entries
       WHERE cloud_user_id = ? AND deleted_at IS NULL
       ORDER BY occurred_at`,
      userId,
    ),
    readRows(
      db,
      `SELECT * FROM events
       WHERE cloud_user_id = ? AND deleted_at IS NULL
       ORDER BY starts_at`,
      userId,
    ),
  ]);

  const exportedAt = new Date().toISOString();
  const journalEntries = journal.map((row) => ({
    ...row,
    tags: parseTags(row.tags),
  }));

  const payload = {
    app: "timae",
    version: EXPORT_VERSION,
    exported_at: exportedAt,
    counts: {
      todos: todos.length,
      journal_entries: journalEntries.length,
      events: events.length,
    },
    todos,
    journal_entries: journalEntries,
    events,
  };

  const file = new File(
    Paths.cache,
    `timae-export-${exportedAt.slice(0, 10)}.json`,
  );

  await file.write(JSON.stringify(payload, null, 2));

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(appCopy.settings.exportUnavailable);
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    UTI: "public.json",
    dialogTitle: appCopy.settings.exportDialogTitle,
  });

  // The sheet has closed; the temporary copy is no longer needed.
  try {
    file.delete();
  } catch {
    // Cache files are cleaned by the system anyway.
  }

  return payload.counts;
}
