import { supabase } from "@/lib/supabase/client";

type DeleteAccountResponse = { deleted?: boolean };

/**
 * Deletes the signed-in account in the cloud. Local rows and the session
 * are cleared by the caller after this resolves.
 */
export async function deleteAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke<DeleteAccountResponse>(
    "delete-account",
    { method: "POST" },
  );

  if (error) {
    throw error;
  }

  if (!data?.deleted) {
    throw new Error("delete_failed");
  }
}
