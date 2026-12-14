import type { SQLiteDatabase } from "expo-sqlite";

export type DataMode = "cloud" | "device";

const key = (userId: string) => `data_mode:${userId}`;

/**
 * The storage choice for one account on this device.
 *
 * - `cloud` (default): local-first SQLite working copy, pushed and
 *   pulled with Supabase.
 * - `device`: the same SQLite store with sync turned off. Rows still
 *   carry `cloud_user_id`, so switching back to cloud can upload them.
 */
export async function readDataMode(
  db: SQLiteDatabase,
  userId: string,
): Promise<DataMode> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    key(userId),
  );

  return row?.value === "device" ? "device" : "cloud";
}

export async function writeDataMode(
  db: SQLiteDatabase,
  userId: string,
  mode: DataMode,
) {
  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    key(userId),
    mode,
    new Date().toISOString(),
  );
}
