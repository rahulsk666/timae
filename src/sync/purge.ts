import { getDatabase } from "@/db";
import { compactDatabase, readDatabaseSize } from "@/db/maintenance";
import { appCopy } from "@/lib/appcopy";
import { queryClient } from "@/providers/query.provider";

import { readDataMode, type DataMode } from "./data-mode";
import { syncNow } from "./engine";
import { countPendingMutations } from "./queue";
import { resetAccountSyncState } from "./state";
import { useSyncStore } from "./store";

export type ClearLocalDataResult = {
  mode: DataMode;
  bytesFreed: number;
};

export type ClearLocalDataOptions = {
  /**
   * Cloud only: run a sync first so every local change reaches Supabase.
   * Defaults to true; sign-out can turn it off once the queue is known
   * to be empty.
   */
  syncFirst?: boolean;
  /**
   * Cloud only: delete queued writes too instead of refusing. Only used
   * after the person explicitly accepts discarding them.
   */
  discardPending?: boolean;
};

/**
 * Remove the signed-in account's local rows without touching the cloud
 * copy (when there is one).
 *
 * Cloud mode syncs first and refuses to clear while writes are still
 * waiting to upload, so the next sync can download a complete copy.
 * Device-only mode clears immediately because the local rows are the
 * only copy — the caller must show a strong confirmation first.
 *
 * Only the account's own rows and queue entries are deleted. Session,
 * settings, other accounts' hidden rows, and legacy guest rows stay.
 */
export async function clearLocalData(
  userId: string,
  options: ClearLocalDataOptions = {},
): Promise<ClearLocalDataResult> {
  const { syncFirst = true, discardPending = false } = options;
  const db = await getDatabase();
  const mode = await readDataMode(db, userId);

  if (useSyncStore.getState().phase === "syncing") {
    throw new Error(appCopy.storageErrors.syncRunning);
  }

  if (mode === "cloud") {
    if (syncFirst) {
      try {
        await syncNow(userId);
      } catch {
        throw new Error(appCopy.storageErrors.syncRequired);
      }
    }

    if (!discardPending) {
      const pending = await countPendingMutations(db, userId);

      if (pending > 0) {
        throw new Error(appCopy.storageErrors.pendingMutations);
      }
    }
  }

  const before = await readDatabaseSize(db);

  await db.withTransactionAsync(async () => {
    for (const table of ["todos", "journal_entries", "events"] as const) {
      await db.runAsync(
        `DELETE FROM ${table} WHERE cloud_user_id = ?`,
        userId,
      );
    }

    await db.runAsync(
      "DELETE FROM sync_queue WHERE cloud_user_id = ?",
      userId,
    );

    // Full pull on the next cloud sync instead of resuming past the
    // rows that were just deleted locally.
    await resetAccountSyncState(db, userId);
  });

  // Best-effort: the rows are already gone inside a committed
  // transaction, so a busy VACUUM must not turn this into a failure.
  try {
    await compactDatabase(db);
  } catch {
    // The file will be compacted on a later pass.
  }

  useSyncStore.getState().reset();
  await queryClient.invalidateQueries();

  const after = await readDatabaseSize(db);

  return {
    mode,
    bytesFreed: Math.max(before - after, 0),
  };
}
