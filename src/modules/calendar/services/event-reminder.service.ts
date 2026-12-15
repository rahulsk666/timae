import { appCopy } from "@/lib/appcopy";
import {
  EVENT_REMINDER_PREFIX,
  NOTIFICATION_ROUTES,
} from "@/modules/notifications/constants/notification.constants";
import {
  cancelNotification,
  cancelNotificationsByPrefix,
  eventReminderId,
  scheduleLocalReminder,
} from "@/modules/notifications/services/notification.service";

import type { CalendarEvent } from "../schema/event.types";

/**
 * Local event reminders.
 *
 * Timae schedules one OS notification per event (`timae:event:<id>`) a
 * set number of minutes before it starts. Nothing is sent through a
 * server. Scheduling is best effort: a denied permission or a missing
 * module must never block saving an event.
 */

export async function cancelEventReminder(eventId: string) {
  await cancelNotification(eventReminderId(eventId));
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

  await scheduleLocalReminder({
    identifier: eventReminderId(event.id),
    title: event.title,
    body: appCopy.notifications.eventSoonBody,
    date: triggerDate,
    route: NOTIFICATION_ROUTES.calendar,
    requestPermission: options.requestPermission ?? true,
  });
}

/** Remove every scheduled event reminder (calendar cleanup). */
export async function cancelAllEventReminders() {
  await cancelNotificationsByPrefix(EVENT_REMINDER_PREFIX);
}
