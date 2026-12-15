/** Every local notification this app schedules starts with this. */
export const NOTIFICATION_PREFIX = "timae:";

export const EVENT_REMINDER_PREFIX = `${NOTIFICATION_PREFIX}event:`;
export const TODO_REMINDER_PREFIX = `${NOTIFICATION_PREFIX}todo:`;
export const JOURNAL_NUDGE_ID = `${NOTIFICATION_PREFIX}journal-daily`;
export const TEST_NOTIFICATION_ID = `${NOTIFICATION_PREFIX}test`;

/** Pre-unification event ids; cancelled on cleanup so nothing lingers. */
export const LEGACY_EVENT_REMINDER_PREFIX = "event-reminder:";

export const REMINDER_CHANNEL_ID = "timae-reminders";

/** Todos remind at 9:00 local time on their due date. */
export const TODO_REMINDER_HOUR = 9;

/** Keeps reconciliation and the OS scheduler bounded. */
export const MAX_LOCAL_REMINDERS = 200;

export const DEFAULT_JOURNAL_NUDGE_TIME = "20:00";

/** Presets instead of a native time picker for the first version. */
export const JOURNAL_NUDGE_TIMES = [
  "08:00",
  "12:00",
  "18:00",
  "20:00",
  "22:00",
] as const;

/** Routes carried in the notification payload for tap handling. */
export const NOTIFICATION_ROUTES = {
  today: "/",
  journal: "/journal",
  calendar: "/calendar",
} as const;

export const notificationKeys = {
  all: ["notifications"] as const,
  permission: ["notifications", "permission"] as const,
  prefs: (userId: string | null) =>
    ["notifications", "prefs", userId] as const,
};
