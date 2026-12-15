import { useCallback, useState } from "react";

import { appCopy } from "@/lib/appcopy";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";

import { exportAccountData } from "../services/export.service";

/** Builds the export file and opens the share sheet. */
export function useExportData() {
  const { userId } = useAuthState();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const exportData = useCallback(async () => {
    if (!userId || isPending) {
      return;
    }

    setIsPending(true);
    setError(null);

    try {
      await exportAccountData(userId);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : appCopy.settings.exportFailed,
      );
      throw err;
    } finally {
      setIsPending(false);
    }
  }, [isPending, userId]);

  return { exportData, isPending, error, clearError };
}
