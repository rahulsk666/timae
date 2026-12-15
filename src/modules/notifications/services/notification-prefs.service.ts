import { getDatabase } from "@/db";

import { DEFAULT_JOURNAL_NUDGE_TIME } from "../constants/notification.constants";

export type NotificationPrefs = {
  events: boolean;
  todos: boolean;
  journalNudge: boolean;
  /** Local `HH:mm` for the daily journal nudge. */
  journalNudgeTime: string;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  events: true,
  todos: true,
  journalNudge: false,
  journalNudgeTime: DEFAULT_JOURNAL_NUDGE_TIME,
};

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const key = (userId: string) => `notification_prefs:${userId}`;

/** Stored JSON is untrusted: fill missing or invalid fields from defaults. */
function normalize(value: unknown): NotificationPrefs {
  if (!value || typeof value !== "object") {
    return DEFAULT_NOTIFICATION_PREFS;
  }

  const raw = value as Partial<NotificationPrefs>;

  return {
    events: raw.events !== false,
    todos: raw.todos !== false,
    journalNudge: raw.journalNudge === true,
    journalNudgeTime:
      typeof raw.journalNudgeTime === "string" &&
      TIME_PATTERN.test(raw.journalNudgeTime)
        ? raw.journalNudgeTime
        : DEFAULT_JOURNAL_NUDGE_TIME,
  };
}

export async function readNotificationPrefs(
  userId: string,
): Promise<NotificationPrefs> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    key(userId),
  );

  if (!row?.value) {
    return DEFAULT_NOTIFICATION_PREFS;
  }

  try {
    return normalize(JSON.parse(row.value));
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export async function writeNotificationPrefs(
  userId: string,
  prefs: NotificationPrefs,
) {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    key(userId),
    JSON.stringify(prefs),
    new Date().toISOString(),
  );
}
