/**
 * Shared fields for every locally stored, syncable row.
 *
 * `cloudUserId` is `null` only for legacy guest rows created by older
 * builds. New rows are always stamped with the signed-in Supabase user
 * id, which keeps accounts apart on the same device and lets device-only
 * data merge into the cloud later.
 */
export type SyncRecord = {
  id: string;
  cloudUserId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type SyncEntity = "todos" | "journal_entries" | "events";

export type SyncOperation = "upsert" | "delete";
