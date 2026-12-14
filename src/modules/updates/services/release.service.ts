import type { SQLiteDatabase } from "expo-sqlite";

import type { AppRelease, ReleasePlatform } from "../api/releases.api";

const cacheKey = (platform: ReleasePlatform) => `app_release:${platform}`;

const DISMISSED_KEY = "update_dismissed";

async function readSetting(db: SQLiteDatabase, key: string) {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    key,
  );

  return row?.value ?? null;
}

async function writeSetting(
  db: SQLiteDatabase,
  key: string,
  value: string | null,
) {
  if (value === null) {
    await db.runAsync("DELETE FROM app_settings WHERE key = ?", key);
    return;
  }

  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    key,
    value,
    new Date().toISOString(),
  );
}

/**
 * Cache the last policy seen for this platform. An offline launch uses
 * it so a required update still gates the app; a first offline launch
 * has nothing cached and simply opens.
 */
export async function readCachedRelease(
  db: SQLiteDatabase,
  platform: ReleasePlatform,
): Promise<AppRelease | null> {
  const value = await readSetting(db, cacheKey(platform));

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as AppRelease;
  } catch {
    return null;
  }
}

export async function writeCachedRelease(
  db: SQLiteDatabase,
  platform: ReleasePlatform,
  release: AppRelease,
) {
  await writeSetting(db, cacheKey(platform), JSON.stringify(release));
}

function releaseKey(release: AppRelease) {
  return `${release.latest_version}:${release.latest_build}`;
}

/** The optional prompt is shown once per release, not on every launch. */
export async function readDismissedRelease(db: SQLiteDatabase) {
  return readSetting(db, DISMISSED_KEY);
}

export async function dismissRelease(
  db: SQLiteDatabase,
  release: AppRelease,
) {
  await writeSetting(db, DISMISSED_KEY, releaseKey(release));
}

export function isDismissed(
  release: AppRelease,
  dismissed: string | null,
) {
  return dismissed === releaseKey(release);
}
