import { getDatabase } from "@/db";
import { createId } from "@/lib/id";
import { enqueueMutation } from "@/sync";

import type {
  CalendarEvent,
  EventStatus,
  UpdateEventInput,
} from "../schema/event.types";
import type { EventRepository } from "./event.interface";

type EventRow = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string;
  all_day: number;
  timezone: string;
  status: string;
  reminder_minutes: number | null;
  device_event_id: string | null;
  device_calendar_id: string | null;
  google_event_id: string | null;
  google_calendar_id: string | null;
  google_etag: string | null;
  google_updated_at: string | null;
  cloud_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function mapEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day === 1,
    timezone: row.timezone,
    status: (row.status as EventStatus) ?? "confirmed",
    reminderMinutes: row.reminder_minutes,
    deviceEventId: row.device_event_id,
    deviceCalendarId: row.device_calendar_id,
    googleEventId: row.google_event_id,
    googleCalendarId: row.google_calendar_id,
    googleEtag: row.google_etag,
    googleUpdatedAt: row.google_updated_at,
    cloudUserId: row.cloud_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

async function findById(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<EventRow>(
    "SELECT * FROM events WHERE id = ? AND deleted_at IS NULL",
    id,
  );

  return row ? mapEvent(row) : null;
}

function deviceTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export const eventLocalRepository: EventRepository = {
  async listUpcoming(cloudUserId, fromIso, limit = 50) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<EventRow>(
      `SELECT * FROM events
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND ends_at >= ?
         AND cloud_user_id IS ?
       ORDER BY starts_at ASC
       LIMIT ?`,
      fromIso,
      cloudUserId,
      limit,
    );

    return rows.map(mapEvent);
  },

  async listInRange(cloudUserId, startIso, endIso) {
    const db = await getDatabase();
    const rows = await db.getAllAsync<EventRow>(
      `SELECT * FROM events
       WHERE deleted_at IS NULL
         AND status != 'cancelled'
         AND starts_at <= ?
         AND ends_at >= ?
         AND cloud_user_id IS ?
       ORDER BY starts_at ASC`,
      endIso,
      startIso,
      cloudUserId,
    );

    return rows.map(mapEvent);
  },

  async create(cloudUserId, input) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const id = createId();

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO events
           (id, title, description, location, starts_at, ends_at,
            all_day, timezone, status, reminder_minutes,
            cloud_user_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        input.title.trim(),
        input.description?.trim() || null,
        input.location?.trim() || null,
        input.startsAt,
        input.endsAt,
        input.allDay ? 1 : 0,
        input.timezone ?? deviceTimezone(),
        input.status ?? "confirmed",
        input.reminderMinutes ?? null,
        cloudUserId,
        now,
        now,
      );

      await enqueueMutation(db, {
        entity: "events",
        entityId: id,
        operation: "upsert",
        cloudUserId,
      });
    });

    const created = await findById(id);

    if (!created) {
      throw new Error("Event was not saved");
    }

    return created;
  },

  async update(id, input: UpdateEventInput) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const fields: string[] = [];
    const values: (string | number | null)[] = [];

    if (input.title !== undefined) {
      fields.push("title = ?");
      values.push(input.title.trim());
    }

    if (input.description !== undefined) {
      fields.push("description = ?");
      values.push(input.description?.trim() || null);
    }

    if (input.location !== undefined) {
      fields.push("location = ?");
      values.push(input.location?.trim() || null);
    }

    if (input.startsAt !== undefined) {
      fields.push("starts_at = ?");
      values.push(input.startsAt);
    }

    if (input.endsAt !== undefined) {
      fields.push("ends_at = ?");
      values.push(input.endsAt);
    }

    if (input.allDay !== undefined) {
      fields.push("all_day = ?");
      values.push(input.allDay ? 1 : 0);
    }

    if (input.timezone !== undefined) {
      fields.push("timezone = ?");
      values.push(input.timezone);
    }

    if (input.status !== undefined) {
      fields.push("status = ?");
      values.push(input.status);
    }

    if (input.reminderMinutes !== undefined) {
      fields.push("reminder_minutes = ?");
      values.push(input.reminderMinutes);
    }

    if (fields.length === 0) {
      return findById(id);
    }

    const row = await db.getFirstAsync<{ cloud_user_id: string | null }>(
      "SELECT cloud_user_id FROM events WHERE id = ? AND deleted_at IS NULL",
      id,
    );

    if (!row) {
      return null;
    }

    fields.push("updated_at = ?");
    values.push(now);

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE events SET ${fields.join(", ")} WHERE id = ?`,
        ...values,
        id,
      );

      await enqueueMutation(db, {
        entity: "events",
        entityId: id,
        operation: "upsert",
        cloudUserId: row.cloud_user_id,
      });
    });

    return findById(id);
  },

  async setDeviceLink(id, link) {
    const db = await getDatabase();

    // Local-only columns: no `updated_at` bump and no sync queue entry,
    // so exporting to the device calendar never looks like a cloud edit.
    await db.runAsync(
      `UPDATE events
       SET device_event_id = ?, device_calendar_id = ?
       WHERE id = ?`,
      link.deviceEventId,
      link.deviceCalendarId,
      id,
    );
  },

  async setGoogleLink(id, link) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const row = await db.getFirstAsync<{ cloud_user_id: string | null }>(
      "SELECT cloud_user_id FROM events WHERE id = ? AND deleted_at IS NULL",
      id,
    );

    if (!row) {
      return;
    }

    // Google links are account data: bump `updated_at` and queue the
    // event so the link reaches the person's other devices.
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE events
         SET google_event_id = ?, google_calendar_id = ?,
             google_etag = ?, google_updated_at = ?, updated_at = ?
         WHERE id = ?`,
        link.googleEventId,
        link.googleCalendarId,
        link.googleEtag,
        link.googleUpdatedAt,
        now,
        id,
      );

      await enqueueMutation(db, {
        entity: "events",
        entityId: id,
        operation: "upsert",
        cloudUserId: row.cloud_user_id,
      });
    });
  },

  async remove(id) {
    const db = await getDatabase();
    const now = new Date().toISOString();
    const row = await db.getFirstAsync<{ cloud_user_id: string | null }>(
      "SELECT cloud_user_id FROM events WHERE id = ? AND deleted_at IS NULL",
      id,
    );

    if (!row) {
      return;
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync(
        "UPDATE events SET deleted_at = ?, updated_at = ? WHERE id = ?",
        now,
        now,
        id,
      );

      await enqueueMutation(db, {
        entity: "events",
        entityId: id,
        operation: "delete",
        cloudUserId: row.cloud_user_id,
      });
    });
  },
};
