import type { SQLiteDatabase } from "expo-sqlite";

import { getDatabase, type SyncEntity } from "@/db";
import { appCopy } from "@/lib/appcopy";
import { supabase } from "@/lib/supabase";
import { queryClient } from "@/providers/query.provider";

import {
  eventToCloud,
  isCloudNewer,
  journalToCloud,
  toIso,
  todoToCloud,
  type EventCloudRow,
  type JournalCloudRow,
  type LocalEventRow,
  type LocalJournalRow,
  type LocalTodoRow,
  type TodoCloudRow,
} from "./mappers";
import { useSyncStore } from "./store";
import { readDataMode } from "./data-mode";
import { writeLastSyncedAt } from "./state";

const PAGE_SIZE = 500;
const PUSH_CHUNK_SIZE = 200;
const MAX_PAGES = 50;

const CURSOR_PREFIX = "cursor:";

type QueueRow = {
  id: number;
  entity: SyncEntity;
  entity_id: string;
  operation: "upsert" | "delete";
  cloud_user_id: string | null;
};

type Cursor = {
  /**
   * `synced_at` of the last row in the previous page, exactly as the
   * server printed it (microseconds included).
   */
  syncedAt: string;
  id: string;
};

type PageResult<Row> = {
  data: Row[] | null;
  error: { message: string } | null;
};
export type SyncResult = {
  pushed: number;
  pulled: number;
};

function cursorKey(entity: SyncEntity, userId: string) {
  return `${CURSOR_PREFIX}${entity}:${userId}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function chunks<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }

  return result;
}

async function readCursor(
  db: SQLiteDatabase,
  entity: SyncEntity,
  userId: string,
): Promise<Cursor | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM sync_state WHERE key = ?",
    cursorKey(entity, userId),
  );

  if (!row) {
    return null;
  }

  try {
    const parsed = JSON.parse(row.value) as Partial<Cursor>;

    if (typeof parsed.syncedAt === "string" && typeof parsed.id === "string") {
      return { syncedAt: parsed.syncedAt, id: parsed.id };
    }
  } catch {
    // A corrupt cursor just means a full pull; safe and idempotent.
  }

  return null;
}

async function writeCursor(
  db: SQLiteDatabase,
  entity: SyncEntity,
  userId: string,
  cursor: Cursor | null,
) {
  if (!cursor) {
    return;
  }

  await db.runAsync(
    `INSERT INTO sync_state (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    cursorKey(entity, userId),
    JSON.stringify(cursor),
    new Date().toISOString(),
  );
}

/**
 * Pull pages until the server runs out. The cursor is `(synced_at, id)`
 * so rows written in the same transaction (identical timestamps) are
 * never skipped at a page boundary. Applying a page twice is harmless
 * because every write is an upsert guarded by `updated_at`.
 */
async function pullPages<Row extends { id: string; synced_at: string }>(
  readPage: (cursor: Cursor | null) => PromiseLike<PageResult<Row>>,
  applyPage: (rows: Row[]) => Promise<void>,
  start: Cursor | null,
): Promise<{ cursor: Cursor | null; rows: number }> {
  let cursor = start;
  let total = 0;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await readPage(cursor);

    if (error) {
      throw new Error(error.message);
    }

    if (!data || data.length === 0) {
      break;
    }

    await applyPage(data);
    total += data.length;

    const last = data[data.length - 1];
    cursor = {
      // Keep the server's exact string: Postgres stores microseconds and
      // `Date#toISOString()` would truncate to milliseconds, making the
      // next `gt` filter re-read the same row.
      syncedAt: last.synced_at.replace(/\+00(?::00)?$/, "Z"),
      id: last.id,
    };

    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return { cursor, rows: total };
}

async function applyTodoRow(
  db: SQLiteDatabase,
  userId: string,
  row: TodoCloudRow,
) {
  const local = await db.getFirstAsync<{ updated_at: string }>(
    "SELECT updated_at FROM todos WHERE id = ?",
    row.id,
  );

  if (local && !isCloudNewer(local.updated_at, row.updated_at)) {
    return;
  }

  await db.runAsync(
    `INSERT INTO todos
       (id, title, notes, due_date, completed_at, priority, position,
        cloud_user_id, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       notes = excluded.notes,
       due_date = excluded.due_date,
       completed_at = excluded.completed_at,
       priority = excluded.priority,
       position = excluded.position,
       cloud_user_id = excluded.cloud_user_id,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at`,
    row.id,
    row.title,
    row.notes,
    row.due_date,
    toIso(row.completed_at),
    row.priority,
    row.position,
    userId,
    toIso(row.created_at) ?? row.created_at,
    toIso(row.updated_at) ?? row.updated_at,
    toIso(row.deleted_at),
  );
}

async function applyJournalRow(
  db: SQLiteDatabase,
  userId: string,
  row: JournalCloudRow,
) {
  const local = await db.getFirstAsync<{ updated_at: string }>(
    "SELECT updated_at FROM journal_entries WHERE id = ?",
    row.id,
  );

  if (local && !isCloudNewer(local.updated_at, row.updated_at)) {
    return;
  }

  await db.runAsync(
    `INSERT INTO journal_entries
       (id, content, occurred_at, mood, tags,
        cloud_user_id, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       content = excluded.content,
       occurred_at = excluded.occurred_at,
       mood = excluded.mood,
       tags = excluded.tags,
       cloud_user_id = excluded.cloud_user_id,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at`,
    row.id,
    row.content,
    toIso(row.occurred_at) ?? row.occurred_at,
    row.mood,
    JSON.stringify(row.tags ?? []),
    userId,
    toIso(row.created_at) ?? row.created_at,
    toIso(row.updated_at) ?? row.updated_at,
    toIso(row.deleted_at),
  );
}

async function applyEventRow(
  db: SQLiteDatabase,
  userId: string,
  row: EventCloudRow,
) {
  const local = await db.getFirstAsync<{ updated_at: string }>(
    "SELECT updated_at FROM events WHERE id = ?",
    row.id,
  );

  if (local && !isCloudNewer(local.updated_at, row.updated_at)) {
    return;
  }

  await db.runAsync(
    `INSERT INTO events
       (id, title, description, location, starts_at, ends_at, all_day,
        timezone, status, reminder_minutes,
        google_event_id, google_calendar_id, google_etag, google_updated_at,
        cloud_user_id, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       description = excluded.description,
       location = excluded.location,
       starts_at = excluded.starts_at,
       ends_at = excluded.ends_at,
       all_day = excluded.all_day,
       timezone = excluded.timezone,
       status = excluded.status,
       reminder_minutes = excluded.reminder_minutes,
       google_event_id = excluded.google_event_id,
       google_calendar_id = excluded.google_calendar_id,
       google_etag = excluded.google_etag,
       google_updated_at = excluded.google_updated_at,
       cloud_user_id = excluded.cloud_user_id,
       created_at = excluded.created_at,
       updated_at = excluded.updated_at,
       deleted_at = excluded.deleted_at`,
    row.id,
    row.title,
    row.description,
    row.location,
    toIso(row.starts_at) ?? row.starts_at,
    toIso(row.ends_at) ?? row.ends_at,
    row.all_day ? 1 : 0,
    row.timezone,
    row.status,
    row.reminder_minutes,
    row.google_event_id,
    row.google_calendar_id,
    row.google_etag,
    toIso(row.google_updated_at),
    userId,
    toIso(row.created_at) ?? row.created_at,
    toIso(row.updated_at) ?? row.updated_at,
    toIso(row.deleted_at),
  );
}

/**
 * Upload one entity's queued rows in chunks small enough for SQLite's
 * bound-variable limit and for a PostgREST request that stays quick on a
 * slow connection.
 */
async function pushTodos(db: SQLiteDatabase, ids: string[]) {
  for (const chunk of chunks(ids, PUSH_CHUNK_SIZE)) {
    const placeholders = chunk.map(() => "?").join(", ");
    const rows = await db.getAllAsync<LocalTodoRow>(
      `SELECT * FROM todos WHERE id IN (${placeholders})`,
      ...chunk,
    );

    if (rows.length === 0) {
      continue;
    }

    const { error } = await supabase
      .from("todos")
      .upsert(rows.map(todoToCloud), { onConflict: "id" });

    if (error) {
      throw new Error(error.message);
    }
  }
}

async function pushJournal(db: SQLiteDatabase, ids: string[]) {
  for (const chunk of chunks(ids, PUSH_CHUNK_SIZE)) {
    const placeholders = chunk.map(() => "?").join(", ");
    const rows = await db.getAllAsync<LocalJournalRow>(
      `SELECT * FROM journal_entries WHERE id IN (${placeholders})`,
      ...chunk,
    );

    if (rows.length === 0) {
      continue;
    }

    const { error } = await supabase
      .from("journal_entries")
      .upsert(rows.map(journalToCloud), { onConflict: "id" });

    if (error) {
      throw new Error(error.message);
    }
  }
}

async function pushEvents(db: SQLiteDatabase, ids: string[]) {
  for (const chunk of chunks(ids, PUSH_CHUNK_SIZE)) {
    const placeholders = chunk.map(() => "?").join(", ");
    const rows = await db.getAllAsync<LocalEventRow>(
      `SELECT * FROM events WHERE id IN (${placeholders})`,
      ...chunk,
    );

    if (rows.length === 0) {
      continue;
    }

    const { error } = await supabase
      .from("events")
      .upsert(rows.map(eventToCloud), { onConflict: "id" });

    if (error) {
      throw new Error(error.message);
    }
  }
}

async function pushEntities(db: SQLiteDatabase, queue: QueueRow[]) {
  const idsFor = (entity: SyncEntity) =>
    queue
      .filter((row) => row.entity === entity)
      .map((row) => row.entity_id);

  // Sequential on purpose: uploads share a connection and a failure in
  // one entity should stop the batch before the queue is cleared.
  await pushTodos(db, idsFor("todos"));
  await pushJournal(db, idsFor("journal_entries"));
  await pushEvents(db, idsFor("events"));
}

/**
 * Upload queued local writes. Queue entries are removed only after the
 * server accepted the whole batch, and only by queue id: a row edited
 * while the request was in flight has a newer queue entry untouched.
 * Tombstones are pushed as regular upserts because clients never delete
 * rows outright; the `delete` operation is only a hint.
 */
async function pushPending(db: SQLiteDatabase, userId: string) {
  const queue = await db.getAllAsync<QueueRow>(
    "SELECT * FROM sync_queue WHERE cloud_user_id = ? ORDER BY id ASC",
    userId,
  );

  if (queue.length === 0) {
    return 0;
  }

  try {
    await pushEntities(db, queue);
  } catch (error) {
    const message = errorMessage(error);

    for (const row of queue) {
      await db.runAsync(
        "UPDATE sync_queue SET attempts = attempts + 1, last_error = ? WHERE id = ?",
        message,
        row.id,
      );
    }

    throw error;
  }

  for (const row of queue) {
    await db.runAsync("DELETE FROM sync_queue WHERE id = ?", row.id);
  }

  return queue.length;
}

async function pullTodos(
  db: SQLiteDatabase,
  userId: string,
  cursor: Cursor | null,
) {
  return pullPages<TodoCloudRow>(
    (pageCursor) => {
      const query = supabase
        .from("todos")
        .select("*")
        .eq("user_id", userId)
        .order("synced_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(PAGE_SIZE);

      return pageCursor
        ? query.or(
            `synced_at.gt.${pageCursor.syncedAt},and(synced_at.eq.${pageCursor.syncedAt},id.gt.${pageCursor.id})`,
          )
        : query;
    },
    async (rows) => {
      await db.withTransactionAsync(async () => {
        for (const row of rows) {
          await applyTodoRow(db, userId, row);
        }
      });
    },
    cursor,
  );
}

async function pullJournal(
  db: SQLiteDatabase,
  userId: string,
  cursor: Cursor | null,
) {
  return pullPages<JournalCloudRow>(
    (pageCursor) => {
      const query = supabase
        .from("journal_entries")
        .select("*")
        .eq("user_id", userId)
        .order("synced_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(PAGE_SIZE);

      return pageCursor
        ? query.or(
            `synced_at.gt.${pageCursor.syncedAt},and(synced_at.eq.${pageCursor.syncedAt},id.gt.${pageCursor.id})`,
          )
        : query;
    },
    async (rows) => {
      await db.withTransactionAsync(async () => {
        for (const row of rows) {
          await applyJournalRow(db, userId, row);
        }
      });
    },
    cursor,
  );
}

async function pullEvents(
  db: SQLiteDatabase,
  userId: string,
  cursor: Cursor | null,
) {
  return pullPages<EventCloudRow>(
    (pageCursor) => {
      const query = supabase
        .from("events")
        .select("*")
        .eq("user_id", userId)
        .order("synced_at", { ascending: true })
        .order("id", { ascending: true })
        .limit(PAGE_SIZE);

      return pageCursor
        ? query.or(
            `synced_at.gt.${pageCursor.syncedAt},and(synced_at.eq.${pageCursor.syncedAt},id.gt.${pageCursor.id})`,
          )
        : query;
    },
    async (rows) => {
      await db.withTransactionAsync(async () => {
        for (const row of rows) {
          await applyEventRow(db, userId, row);
        }
      });
    },
    cursor,
  );
}

/**
 * One full round trip: push local writes, then pull everything newer
 * than each table's cursor. Push runs first so a local edit made before
 * the pull wins when its timestamp is newer, and so guest rows adopted
 * at sign-in reach the account immediately.
 */
export async function syncWorkspace(
  db: SQLiteDatabase,
  userId: string,
): Promise<SyncResult> {
  const pushed = await pushPending(db, userId);
  let pulled = 0;

  const pullers: {
    entity: SyncEntity;
    pull: (
      db: SQLiteDatabase,
      userId: string,
      cursor: Cursor | null,
    ) => Promise<{ cursor: Cursor | null; rows: number }>;
  }[] = [
    { entity: "todos", pull: pullTodos },
    { entity: "journal_entries", pull: pullJournal },
    { entity: "events", pull: pullEvents },
  ];

  for (const { entity, pull } of pullers) {
    const cursor = await readCursor(db, entity, userId);
    const { cursor: next, rows } = await pull(db, userId, cursor);
    await writeCursor(db, entity, userId, next);
    pulled += rows;
  }

  return { pushed, pulled };
}

const inFlight = new Map<string, Promise<SyncResult>>();

function looksOffline(error: unknown) {
  const message = errorMessage(error).toLowerCase();

  return (
    message.includes("network request failed") ||
    message.includes("failed to fetch") ||
    message.includes("networkerror") ||
    message.includes("internet connection appears to be offline") ||
    message.includes("timed out")
  );
}

/**
 * Sync once for a signed-in workspace, deduplicated while a run is in
 * flight. The store and React Query are refreshed on completion so every
 * screen sees the merged rows without its own plumbing.
 */
export function syncNow(userId: string): Promise<SyncResult> {
  const running = inFlight.get(userId);

  if (running) {
    return running;
  }

  const run = (async () => {
    const db = await getDatabase();
    const mode = await readDataMode(db, userId);

    // Device-only accounts keep every write local. Returning before the
    // store flips to "syncing" keeps Settings honest.
    if (mode === "device") {
      return { pushed: 0, pulled: 0 };
    }

    useSyncStore.getState().start();

    try {
      const result = await syncWorkspace(db, userId);

      const at = new Date().toISOString();

      useSyncStore.getState().succeed(at);

      try {
        await writeLastSyncedAt(db, userId, at);
      } catch {
        // A missing settings row must not turn a good sync into a failure.
      }

      await queryClient.invalidateQueries();

      return result;
    } catch (error) {
      const offline = looksOffline(error);

      useSyncStore
        .getState()
        .fail(
          offline ? "offline" : "error",
          offline ? appCopy.syncErrors.offline : appCopy.syncErrors.failed,
        );

      throw error;
    } finally {
      inFlight.delete(userId);
    }
  })();

  inFlight.set(userId, run);

  return run;
}

/**
 * Startup variant of `syncNow`. Never lets sync hold the splash for
 * longer than `timeoutMs`: the run continues in the background and the
 * app opens on local data, which is the whole point of local-first.
 */
export async function syncAtStartup(userId: string, timeoutMs = 5000) {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });

  try {
    await Promise.race([
      syncNow(userId).then(
        () => "synced" as const,
        () => "failed" as const,
      ),
      timeout,
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
