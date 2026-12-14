import type { SQLiteDatabase } from "expo-sqlite";

/**
 * On-disk size of the SQLite database. Reads the page count after a
 * checkpoint so the number reflects the main file rather than a stale
 * WAL that is about to be folded back in.
 */
export async function readDatabaseSize(db: SQLiteDatabase): Promise<number> {
  const pageCount = await db.getFirstAsync<{ page_count: number }>(
    "PRAGMA page_count",
  );
  const pageSize = await db.getFirstAsync<{ page_size: number }>(
    "PRAGMA page_size",
  );

  return (pageCount?.page_count ?? 0) * (pageSize?.page_size ?? 0);
}

/**
 * Return free pages to the filesystem. Truncating the WAL first means
 * the main file actually shrinks instead of keeping the deleted pages
 * in the write-ahead log.
 *
 * Must run outside a transaction.
 */
export async function compactDatabase(db: SQLiteDatabase) {
  await db.execAsync("PRAGMA wal_checkpoint(TRUNCATE);");
  await db.execAsync("VACUUM;");
}
