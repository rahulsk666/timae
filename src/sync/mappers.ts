import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];

export type TodoCloudRow = Tables["todos"]["Row"];
export type JournalCloudRow = Tables["journal_entries"]["Row"];
export type EventCloudRow = Tables["events"]["Row"];

export type LocalTodoRow = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string;
  completed_at: string | null;
  priority: number;
  position: number;
  cloud_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type LocalJournalRow = {
  id: string;
  content: string;
  occurred_at: string;
  mood: string | null;
  tags: string;
  cloud_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type LocalEventRow = {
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
  device_event_id?: string | null;
  device_calendar_id?: string | null;
  google_event_id: string | null;
  google_calendar_id: string | null;
  google_etag: string | null;
  google_updated_at: string | null;
  cloud_user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/**
 * PostgREST returns `timestamptz` with its own offset formatting while
 * local rows are always `Date#toISOString()`. Normalising both sides to
 * the same shape makes string comparison and SQLite storage predictable.
 */
export function toIso(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function parseTags(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);

    if (Array.isArray(parsed)) {
      return parsed.filter((tag): tag is string => typeof tag === "string");
    }
  } catch {
    // Fall through to an empty list below.
  }

  return [];
}

function owner(row: { cloud_user_id: string | null }) {
  if (!row.cloud_user_id) {
    throw new Error("Cannot upload a row without an owner");
  }

  return row.cloud_user_id;
}

export function todoToCloud(
  row: LocalTodoRow,
): Tables["todos"]["Insert"] {
  return {
    id: row.id,
    user_id: owner(row),
    title: row.title,
    notes: row.notes,
    due_date: row.due_date,
    completed_at: toIso(row.completed_at),
    priority: row.priority,
    position: row.position,
    created_at: toIso(row.created_at) ?? undefined,
    updated_at: toIso(row.updated_at) ?? undefined,
    deleted_at: toIso(row.deleted_at),
  };
}

export function journalToCloud(
  row: LocalJournalRow,
): Tables["journal_entries"]["Insert"] {
  return {
    id: row.id,
    user_id: owner(row),
    content: row.content,
    occurred_at: toIso(row.occurred_at) ?? row.occurred_at,
    mood: row.mood,
    tags: parseTags(row.tags),
    created_at: toIso(row.created_at) ?? undefined,
    updated_at: toIso(row.updated_at) ?? undefined,
    deleted_at: toIso(row.deleted_at),
  };
}

export function eventToCloud(
  row: LocalEventRow,
): Tables["events"]["Insert"] {
  return {
    id: row.id,
    user_id: owner(row),
    title: row.title,
    description: row.description,
    location: row.location,
    starts_at: toIso(row.starts_at) ?? row.starts_at,
    ends_at: toIso(row.ends_at) ?? row.ends_at,
    all_day: row.all_day === 1,
    timezone: row.timezone,
    status: row.status,
    reminder_minutes: row.reminder_minutes,
    google_event_id: row.google_event_id,
    google_calendar_id: row.google_calendar_id,
    google_etag: row.google_etag,
    google_updated_at: toIso(row.google_updated_at),
    created_at: toIso(row.created_at) ?? undefined,
    updated_at: toIso(row.updated_at) ?? undefined,
    deleted_at: toIso(row.deleted_at),
  };
}

/** True when the cloud row is at least as new as the local row. */
export function isCloudNewer(
  localUpdatedAt: string | null | undefined,
  cloudUpdatedAt: string,
) {
  if (!localUpdatedAt) {
    return true;
  }

  const local = Date.parse(localUpdatedAt);
  const cloud = Date.parse(cloudUpdatedAt);

  if (Number.isNaN(local) || Number.isNaN(cloud)) {
    return true;
  }

  return cloud >= local;
}
