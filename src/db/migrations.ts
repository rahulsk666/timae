import type { SQLiteDatabase } from "expo-sqlite";

type Migration = {
  version: number;
  name: string;
  sql: string;
};

/**
 * Forward-only local schema history.
 *
 * Never edit a migration that has shipped. Add a new one with the next
 * version instead. The runner records progress with `PRAGMA user_version`,
 * so each migration is applied exactly once per device.
 */
const migrations: Migration[] = [
  {
    version: 1,
    name: "initial_local_schema",
    sql: `
      CREATE TABLE todos (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        notes TEXT,
        due_date TEXT NOT NULL,
        completed_at TEXT,
        priority INTEGER NOT NULL DEFAULT 0,
        position INTEGER NOT NULL DEFAULT 0,
        cloud_user_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX todos_due_idx
        ON todos (cloud_user_id, due_date)
        WHERE deleted_at IS NULL;

      CREATE INDEX todos_updated_idx
        ON todos (updated_at);

      CREATE TABLE journal_entries (
        id TEXT PRIMARY KEY NOT NULL,
        content TEXT NOT NULL,
        occurred_at TEXT NOT NULL,
        mood TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        cloud_user_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX journal_entries_occurred_idx
        ON journal_entries (cloud_user_id, occurred_at DESC)
        WHERE deleted_at IS NULL;

      CREATE INDEX journal_entries_updated_idx
        ON journal_entries (updated_at);

      CREATE TABLE events (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        location TEXT,
        starts_at TEXT NOT NULL,
        ends_at TEXT NOT NULL,
        all_day INTEGER NOT NULL DEFAULT 0,
        timezone TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed',
        reminder_minutes INTEGER,
        cloud_user_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX events_starts_idx
        ON events (cloud_user_id, starts_at)
        WHERE deleted_at IS NULL;

      CREATE INDEX events_updated_idx
        ON events (updated_at);

      CREATE TABLE sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        operation TEXT NOT NULL CHECK (operation IN ('upsert', 'delete')),
        cloud_user_id TEXT,
        created_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_error TEXT
      );

      CREATE INDEX sync_queue_entity_idx
        ON sync_queue (entity, entity_id);

      CREATE INDEX sync_queue_cloud_user_idx
        ON sync_queue (cloud_user_id);

      CREATE TABLE sync_state (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: "device_calendar_cache",
    sql: `
      CREATE TABLE device_calendars (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        source TEXT,
        color TEXT,
        selected INTEGER NOT NULL DEFAULT 1,
        synced_at TEXT NOT NULL
      );

      CREATE TABLE device_events (
        id TEXT PRIMARY KEY NOT NULL,
        device_event_id TEXT NOT NULL,
        calendar_id TEXT NOT NULL,
        title TEXT NOT NULL,
        location TEXT,
        notes TEXT,
        starts_at TEXT NOT NULL,
        ends_at TEXT NOT NULL,
        all_day INTEGER NOT NULL DEFAULT 0,
        timezone TEXT,
        status TEXT,
        cached_at TEXT NOT NULL
      );

      CREATE INDEX device_events_range_idx
        ON device_events (starts_at, ends_at);

      CREATE INDEX device_events_calendar_idx
        ON device_events (calendar_id);
    `,
  },
  {
    version: 3,
    name: "event_device_links",
    sql: `
      ALTER TABLE events ADD COLUMN device_event_id TEXT;
      ALTER TABLE events ADD COLUMN device_calendar_id TEXT;
    `,
  },
  {
    version: 4,
    name: "google_calendars",
    sql: `
      CREATE TABLE google_calendars (
        id TEXT PRIMARY KEY NOT NULL,
        summary TEXT NOT NULL,
        color TEXT,
        primary_calendar INTEGER NOT NULL DEFAULT 0,
        access_role TEXT NOT NULL DEFAULT 'reader',
        selected INTEGER NOT NULL DEFAULT 0,
        synced_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 5,
    name: "google_event_cache",
    sql: `
      CREATE TABLE google_events (
        id TEXT PRIMARY KEY NOT NULL,
        calendar_id TEXT NOT NULL,
        title TEXT NOT NULL,
        location TEXT,
        notes TEXT,
        starts_at TEXT NOT NULL,
        ends_at TEXT NOT NULL,
        all_day INTEGER NOT NULL DEFAULT 0,
        timezone TEXT,
        status TEXT,
        google_updated_at TEXT,
        etag TEXT,
        recurring_event_id TEXT,
        cached_at TEXT NOT NULL
      );

      CREATE INDEX google_events_range_idx
        ON google_events (starts_at, ends_at);

      CREATE INDEX google_events_calendar_idx
        ON google_events (calendar_id);

      CREATE TABLE google_sync_state (
        calendar_id TEXT PRIMARY KEY NOT NULL,
        sync_token TEXT,
        last_synced_at TEXT NOT NULL
      );
    `,
  },
  {
    version: 6,
    name: "event_google_links",
    sql: `
      ALTER TABLE events ADD COLUMN google_event_id TEXT;
      ALTER TABLE events ADD COLUMN google_calendar_id TEXT;
      ALTER TABLE events ADD COLUMN google_etag TEXT;
      ALTER TABLE events ADD COLUMN google_updated_at TEXT;

      CREATE INDEX events_google_event_idx
        ON events (google_event_id)
        WHERE google_event_id IS NOT NULL;
    `,
  },
];

export async function runMigrations(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const currentVersion = row?.user_version ?? 0;

  for (const migration of migrations) {
    if (migration.version <= currentVersion) {
      continue;
    }

    await db.withTransactionAsync(async () => {
      await db.execAsync(migration.sql);
      await db.execAsync(`PRAGMA user_version = ${migration.version};`);
    });
  }
}

export const LATEST_LOCAL_SCHEMA_VERSION =
  migrations[migrations.length - 1]?.version ?? 0;
