import { getDatabase } from "@/db";

import type { Profile } from "../api/profile.api";

const cacheKey = (userId: string) => `profile_cache:${userId}`;

/**
 * Profile metadata lives in Supabase, but the app is local-first: the
 * last profile seen is kept in `app_settings` so the Settings card and
 * the edit screen still render offline.
 */
export async function readCachedProfile(
  userId: string,
): Promise<Profile | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    cacheKey(userId),
  );

  if (!row?.value) {
    return null;
  }

  try {
    return JSON.parse(row.value) as Profile;
  } catch {
    return null;
  }
}

export async function writeCachedProfile(userId: string, profile: Profile) {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    cacheKey(userId),
    JSON.stringify(profile),
    new Date().toISOString(),
  );
}
