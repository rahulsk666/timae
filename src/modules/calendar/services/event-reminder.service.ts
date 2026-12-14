import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";

import { getDatabase } from "@/db";

import type { CalendarEvent } from "../schema/event.types";

/**
 * Local event reminders.
 *
 * Timae schedules one OS notification per event (`event-reminder:<id>`)
 * a set number of minutes before it starts. Nothing is sent through a
 * server. Scheduling is best effort: a denied permission or a missing
 * module must never block saving an event.
 */

const REMINDER_PREFIX = "event-reminder:";
const CHANNEL_ID = "event-reminders";

const reminderId = (eventId: string) => `${REMINDER_PREFIX}${eventId}`;

async function ensureChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Event reminders",
    importance: AndroidImportance.HIGH,
  });
}

async function hasPermission(request: boolean) {
  const current = await Notifications.getPermissionsAsync();

  if (current.granted) {
    return true;
  }

  if (!request) {
    return false;
  }

  const next = await Notifications.requestPermissionsAsync();

  return next.granted;
}

export async function cancelEventReminder(eventId: string) {
  try {
    await Notifications.cancelScheduledNotificationAsync(reminderId(eventId));
  } catch {
    // Notifications unavailable; nothing to cancel.
  }
}

/**
 * Replace the event's scheduled reminder. Pass `requestPermission:
 * false` for background rebuilds that must not prompt.
 */
export async function scheduleEventReminder(
  event: Pick<
    CalendarEvent,
    "id" | "title" | "startsAt" | "reminderMinutes"
  >,
  options: { requestPermission?: boolean } = {},
) {
  await cancelEventReminder(event.id);

  if (event.reminderMinutes == null) {
    return;
  }

  const triggerDate = new Date(
    new Date(event.startsAt).getTime() - event.reminderMinutes * 60_000,
  );

  if (Number.isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) {
    return;
  }

  try {
    if (!(await hasPermission(options.requestPermission ?? true))) {
      return;
    }

    await ensureChannel();

    await Notifications.scheduleNotificationAsync({
      identifier: reminderId(event.id),
      content: {
        title: event.title,
        body: "Starts soon.",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    // A reminder is a convenience; the event is already saved.
  }
}

/** Remove every Timae reminder (clear local data, sign-out cleanup). */
export async function cancelAllEventReminders() {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    for (const request of scheduled) {
      if (request.identifier.startsWith(REMINDER_PREFIX)) {
        await Notifications.cancelScheduledNotificationAsync(
          request.identifier,
        );
      }
    }
  } catch {
    // Notifications unavailable; nothing to cancel.
  }
}

/**
 * Rebuild reminders from the local events. Runs when the calendar opens
 * and only when notifications are already allowed, so it never prompts.
 */
export async function reconcileEventReminders(userId: string) {
  try {
    if (!(await hasPermission(false))) {
      return;
    }

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    for (const request of scheduled) {
      if (request.identifier.startsWith(REMINDER_PREFIX)) {
        await Notifications.cancelScheduledNotificationAsync(
          request.identifier,
        );
      }
    }

    const db = await getDatabase();
    const rows = await db.getAllAsync<{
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
       LIMIT 200`,
      userId,
      new Date().toISOString(),
    );

    for (const row of rows) {
      await scheduleEventReminder(
        {
          id: row.id,
          title: row.title,
          startsAt: row.starts_at,
          reminderMinutes: row.reminder_minutes,
        },
        { requestPermission: false },
      );
    }
  } catch {
    // Never block the calendar on reminder bookkeeping.
  }
}
