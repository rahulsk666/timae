import * as SQLite from "expo-sqlite";

import { runMigrations } from "./migrations";

export const DATABASE_NAME = "timae.db";

let connection: Promise<SQLite.SQLiteDatabase> | null = null;

async function connect() {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

  // WAL keeps reads responsive while a write is in flight. Foreign keys
  // are off by default in SQLite and must be enabled per connection.
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  await runMigrations(db);

  return db;
}

/**
 * The app's single SQLite connection.
 *
 * Opening and migrating happens once; every repository awaits the same
 * promise. If startup fails the promise is cleared so a later attempt can
 * retry instead of being stuck on a rejected promise.
 */
export function getDatabase() {
  connection ??= connect().catch((error) => {
    connection = null;
    throw error;
  });

  return connection;
}

/** Test/reset helper: closes the connection so the next open re-migrates. */
export async function closeDatabase() {
  if (!connection) {
    return;
  }

  const db = await connection;
  await db.closeAsync();
  connection = null;
}
