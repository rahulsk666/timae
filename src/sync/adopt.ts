import type { SQLiteDatabase } from "expo-sqlite";

/**
 * Claim guest rows for the account that just signed in.
 *
 * Until cloud sync ships this keeps a first sign-in from hiding the
 * data someone already wrote as a guest. The operation is idempotent,
 * only touches rows with no owner, and preserves IDs so a later cloud
 * merge can still reconcile by UUID.
 */
export async function adoptGuestWorkspace(
  db: SQLiteDatabase,
  cloudUserId: string,
) {
  await db.withTransactionAsync(async () => {
    for (const table of ["todos", "journal_entries", "events"] as const) {
      await db.runAsync(
        `UPDATE ${table} SET cloud_user_id = ? WHERE cloud_user_id IS NULL`,
        cloudUserId,
      );
    }

    await db.runAsync(
      "UPDATE sync_queue SET cloud_user_id = ? WHERE cloud_user_id IS NULL",
      cloudUserId,
    );
  });
}
