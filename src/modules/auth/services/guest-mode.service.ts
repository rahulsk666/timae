import { getDatabase } from "@/db";

const GUEST_MODE_KEY = "guest_mode";

/**
 * Remove the retired guest flag. Older builds stored `guest_mode = 1`
 * to reopen the app without signing in; the welcome screen is now the
 * only entry point, so the flag is cleared whenever an account signs in
 * (and whenever it is found during cleanup).
 */
export async function disableGuestMode() {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM app_settings WHERE key = ?", GUEST_MODE_KEY);
}
