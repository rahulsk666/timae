import { useCallback, useState } from "react";

import { appCopy } from "@/lib/appcopy";

import { deleteAccount } from "../api/account.api";

/** Cloud-side account deletion; the screen handles local cleanup. */
export function useDeleteAccount() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const remove = useCallback(async () => {
    setIsPending(true);
    setError(null);

    try {
      await deleteAccount();
    } catch (err) {
      setError(appCopy.settings.deleteAccountFailed);
      throw err;
    } finally {
      setIsPending(false);
    }
  }, []);

  return { remove, isPending, error, clearError };
}
