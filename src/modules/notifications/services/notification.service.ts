import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Linking, Platform } from "react-native";

import { getDatabase } from "@/db";
import { appCopy } from "@/lib/appcopy";
import { todayKey } from "@/lib/date";

import {
  EVENT_REMINDER_PREFIX,
  JOURNAL_NUDGE_ID,
  LEGACY_EVENT_REMINDER_PREFIX,
  MAX_LOCAL_REMINDERS,
  NOTIFICATION_PREFIX,
  NOTIFICATION_ROUTES,
  REMINDER_CHANNEL_ID,
  TEST_NOTIFICATION_ID,
  TODO_REMINDER_HOUR,
  TODO_REMINDER_PREFIX,
} from "../constants/notification.constants";
import { readNotificationPrefs } from "./notification-prefs.service";

/**
 * Local notifications for timae.
 *
 * Identifiers are namespaced (`timae:event:<id>`, `timae:todo:<id>`,
 * `timae:journal-daily`), so one cleanup pass can rebuild or remove
 * everything without touching notifications from other sources.
 *
 * Scheduling is best effort: a denied permission or a missing native
 * module must never block the action that triggered it.
 */

export type NotificationPermission = {
  granted: boolean;
  canAskAgain: boolean;
  status: "granted" | "denied" | "undetermined";
};

export const eventReminderId = (eventId: string) =>
  `${EVENT_REMINDER_PREFIX}${eventId}`;

export const todoReminderId = (todoId: string) =>
  `${TODO_REMINDER_PREFIX}${todoId}`;

async function ensureChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: "Timae reminders",
    importance: AndroidImportance.HIGH,
  });
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  const current = await Notifications.getPermissionsAsync();
  const iosStatus = current.ios?.status;
  const granted =
    current.granted ||
    // `IosAuthorizationStatus` is re-exported through `export *`,
    // which eslint's import/namespace cannot resolve (TypeScript can).
    // eslint-disable-next-line import/namespace
    iosStatus === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    // eslint-disable-next-line import/namespace
    iosStatus === Notifications.IosAuthorizationStatus.EPHEMERAL;

  return {
    granted,
    canAskAgain: current.canAskAgain,
    // Without permission and without another chance to ask, the only
    // way forward is the system settings screen.
    status: granted
      ? "granted"
      : current.canAskAgain
        ? "undetermined"
        : "denied",
  };
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  // Android 13 only shows the prompt once a channel exists.
  await ensureChannel();

  const current = await getNotificationPermission();

  if (current.granted || !current.canAskAgain) {
    return current;
  }

  try {
    await Notifications.requestPermissionsAsync();
  } catch {
    // Fall through to the refreshed status below.
  }

  return getNotificationPermission();
}

export async function openNotificationSettings() {
  try {
    await Linking.openSettings();
  } catch {
    // No settings screen to open; the in-app status already explains it.
  }
}

async function hasPermission(request: boolean) {
  const current = await getNotificationPermission();

  if (current.granted) {
    return true;
  }

  if (!request) {
    return false;
  }

  return (await requestNotificationPermission()).granted;
}

export async function cancelNotification(identifier: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Notifications unavailable; nothing to cancel.
  }
}

export async function cancelNotificationsByPrefix(prefix: string) {
  try {
    const scheduled =
      await Notifications.getAllScheduledNotificationsAsync();

    await Promise.all(
      scheduled
        .filter((request) => request.identifier.startsWith(prefix))
        .map((request) =>
          Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          ),
        ),
    );
  } catch {
    // Notifications unavailable; nothing to cancel.
  }
}

/** Remove every Timae notification, including legacy event ids. */
export async function cancelAllTimaeNotifications() {
  try {
    const scheduled =
      await Notifications.getAllScheduledNotificationsAsync();

    await Promise.all(
      scheduled
        .filter(
          (request) =>
            request.identifier.startsWith(NOTIFICATION_PREFIX) ||
            request.identifier.startsWith(
              LEGACY_EVENT_REMINDER_PREFIX,
            ),
        )
        .map((request) =>
          Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          ),
        ),
    );
  } catch {
    // Notifications unavailable; nothing to cancel.
  }
}

type LocalReminder = {
  identifier: string;
  title: string;
  body: string;
  date: Date;
  route: string;
};

async function scheduleAtDate({
  identifier,
  title,
  body,
  date,
  route,
}: LocalReminder) {
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
    return false;
  }

  try {
    await ensureChannel();

    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title, body, data: { url: route } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: REMINDER_CHANNEL_ID,
      },
    });

    return true;
  } catch {
    return false;
  }
}

/** Schedule one dated reminder, optionally asking for permission first. */
export async function scheduleLocalReminder(
  input: LocalReminder & { requestPermission?: boolean },
) {
  const { requestPermission = false, ...reminder } = input;

  if (!(await hasPermission(requestPermission))) {
    return false;
  }

  await cancelNotification(reminder.identifier);

  return scheduleAtDate(reminder);
}

function todoReminderDate(dueDate: string) {
  const [year, month, day] = dueDate.split("-").map(Number);

  if (!year || !month || !day) {
    return null;
  }

  const date = new Date(
    year,
    month - 1,
    day,
    TODO_REMINDER_HOUR,
    0,
    0,
    0,
  );

  return date.getTime() > Date.now() ? date : null;
}

export async function scheduleTodoReminder(
  todo: {
    id: string;
    title: string;
    dueDate: string;
    completedAt: string | null;
  },
  options: { requestPermission?: boolean } = {},
) {
  await cancelNotification(todoReminderId(todo.id));

  if (todo.completedAt) {
    return false;
  }

  const date = todoReminderDate(todo.dueDate);

  if (!date) {
    return false;
  }

  return scheduleLocalReminder({
    identifier: todoReminderId(todo.id),
    title: todo.title,
    body: appCopy.notifications.todoDueBody,
    date,
    route: NOTIFICATION_ROUTES.today,
    requestPermission: options.requestPermission ?? true,
  });
}

export async function cancelTodoReminder(todoId: string) {
  await cancelNotification(todoReminderId(todoId));
}

export async function scheduleDailyJournalNudge(
  time: string,
  options: { requestPermission?: boolean } = {},
) {
  await cancelNotification(JOURNAL_NUDGE_ID);

  const [hour, minute] = time.split(":").map(Number);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return false;
  }

  if (!(await hasPermission(options.requestPermission ?? false))) {
    return false;
  }

  try {
    await ensureChannel();

    await Notifications.scheduleNotificationAsync({
      identifier: JOURNAL_NUDGE_ID,
      content: {
        title: appCopy.notifications.journalNudgeTitle,
        body: appCopy.notifications.journalNudgeBody,
        data: { url: NOTIFICATION_ROUTES.journal },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: REMINDER_CHANNEL_ID,
      },
    });

    return true;
  } catch {
    return false;
  }
}

/** A short-delay notification so the Settings test button shows one. */
export async function scheduleTestNotification() {
  if (!(await hasPermission(true))) {
    return false;
  }

  try {
    await ensureChannel();
    await Notifications.cancelScheduledNotificationAsync(
      TEST_NOTIFICATION_ID,
    );

    await Notifications.scheduleNotificationAsync({
      identifier: TEST_NOTIFICATION_ID,
      content: {
        title: appCopy.notifications.testTitle,
        body: appCopy.notifications.testBody,
        data: { url: NOTIFICATION_ROUTES.today },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        channelId: REMINDER_CHANNEL_ID,
      },
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Rebuild every Timae local notification from the local rows and the
 * account's preferences. Silent (never prompts) and idempotent; called on
 * app entry, when the calendar opens, and after preference changes.
 */
export async function reconcileLocalNotifications(userId: string) {
  try {
    if (!(await getNotificationPermission()).granted) {
      return;
    }

    const prefs = await readNotificationPrefs(userId);

    await cancelAllTimaeNotifications();

    const db = await getDatabase();
    const nowIso = new Date().toISOString();

    if (prefs.events) {
      const events = await db.getAllAsync<{
        id: string;
        title: string;
        starts_at: string;
        reminder_minutes: number;
      }>(
        `SELECT id, title, starts_at, reminder_minutes FROM events
         WHERE deleted_at IS NULL
           AND reminder_minutes IS NOT NULL
           AND cloud_user_id IS ?
           AND starts_at > ?
         ORDER BY starts_at ASC
         LIMIT ?`,
        userId,
        nowIso,
        MAX_LOCAL_REMINDERS,
      );

      for (const event of events) {
        await scheduleAtDate({
          identifier: eventReminderId(event.id),
          title: event.title,
          body: appCopy.notifications.eventSoonBody,
          date: new Date(
            new Date(event.starts_at).getTime() -
              event.reminder_minutes * 60_000,
          ),
          route: NOTIFICATION_ROUTES.calendar,
        });
      }
    }

    if (prefs.todos) {
      const todos = await db.getAllAsync<{
        id: string;
        title: string;
        due_date: string;
      }>(
        `SELECT id, title, due_date FROM todos
         WHERE deleted_at IS NULL
           AND completed_at IS NULL
           AND cloud_user_id IS ?
           AND due_date >= ?
         ORDER BY due_date ASC
         LIMIT ?`,
        userId,
        todayKey(),
        MAX_LOCAL_REMINDERS,
      );

      for (const todo of todos) {
        const date = todoReminderDate(todo.due_date);

        if (!date) {
          continue;
        }

        await scheduleAtDate({
          identifier: todoReminderId(todo.id),
          title: todo.title,
          body: appCopy.notifications.todoDueBody,
          date,
          route: NOTIFICATION_ROUTES.today,
        });
      }
    }

    if (prefs.journalNudge) {
      await scheduleDailyJournalNudge(prefs.journalNudgeTime);
    }
  } catch {
    // Never block the app on notification bookkeeping.
  }
}
