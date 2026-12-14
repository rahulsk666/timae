import type { SQLiteDatabase } from "expo-sqlite";

import type { SyncEntity, SyncOperation } from "@/db/types";

type EnqueueInput = {
  entity: SyncEntity;
  entityId: string;
  operation: SyncOperation;
  cloudUserId: string | null;
};

/**
 * Record a local write for the future sync engine.
 *
 * Only the latest mutation per row is kept: if a todo is edited twice
 * before it syncs, the queue stores a single upsert. Delete mutates the
 * local row in place, so a stale upsert for the same id is harmless and
 * gets replaced here.
 */
export async function enqueueMutation(
  db: SQLiteDatabase,
  input: EnqueueInput,
) {
  const now = new Date().toISOString();

  await db.runAsync(
    "DELETE FROM sync_queue WHERE entity = ? AND entity_id = ?",
    input.entity,
    input.entityId,
  );

  await db.runAsync(
    `INSERT INTO sync_queue
       (entity, entity_id, operation, cloud_user_id, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    input.entity,
    input.entityId,
    input.operation,
    input.cloudUserId,
    now,
  );
}

/** Number of writes waiting for the network for this workspace. */
export async function countPendingMutations(
  db: SQLiteDatabase,
  cloudUserId: string | null,
) {
  const row = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM sync_queue WHERE cloud_user_id IS ?",
    cloudUserId,
  );

  return row?.count ?? 0;
}

export async function clearPendingMutations(
  db: SQLiteDatabase,
  cloudUserId: string | null,
) {
  await db.runAsync(
    "DELETE FROM sync_queue WHERE cloud_user_id IS ?",
    cloudUserId,
  );
}
