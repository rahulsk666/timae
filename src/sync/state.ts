import type { SQLiteDatabase } from "expo-sqlite";

const key = (userId: string) => `last_synced_at:${userId}`;

const CURSOR_PREFIX = "cursor:";

/** Last successful sync for this account on this device. */
export async function readLastSyncedAt(
  db: SQLiteDatabase,
  userId: string,
): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM sync_state WHERE key = ?",
    key(userId),
  );

  return row?.value ?? null;
}

export async function writeLastSyncedAt(
  db: SQLiteDatabase,
  userId: string,
  at: string,
) {
  await db.runAsync(
    `INSERT INTO sync_state (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    key(userId),
    at,
    at,
  );
}

/**
 * Forget where this account's pull stopped. The next cloud sync starts
 * from the beginning, which is what makes "clear local data" safe: the
 * rows still live in Supabase and download again on the next run.
 */
export async function resetAccountSyncState(
  db: SQLiteDatabase,
  userId: string,
) {
  await db.runAsync(
    "DELETE FROM sync_state WHERE key = ? OR key LIKE ?",
    key(userId),
    `${CURSOR_PREFIX}%:${userId}`,
  );
}
