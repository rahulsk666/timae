import { useQuery } from "@tanstack/react-query";

import { getDatabase } from "@/db";
import { readDatabaseSize } from "@/db/maintenance";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import { countPendingMutations } from "@/sync";
import { readDataMode, type DataMode } from "@/sync/data-mode";
import { readLastSyncedAt } from "@/sync/state";
import { useSyncStore } from "@/sync/store";

export const syncKeys = {
  overview: (cloudUserId: string | null) =>
    ["sync", "overview", cloudUserId ?? "none"] as const,
};

type SyncOverview = {
  pending: number;
  lastSyncedAt: string | null;
  dataMode: DataMode;
  databaseBytes: number;
};

/**
 * Everything Settings needs for the data and sync cards: the account's
 * mode, durable last-sync timestamp, local database size, and the live
 * phase from this launch. The query refreshes after every sync because
 * the engine invalidates all queries on completion.
 */
export function useSyncOverview() {
  const { userId } = useAuthState();
  const phase = useSyncStore((state) => state.phase);
  const liveLastSyncedAt = useSyncStore((state) => state.lastSyncedAt);
  const error = useSyncStore((state) => state.error);

  const query = useQuery<SyncOverview>({
    queryKey: syncKeys.overview(userId),
    queryFn: async () => {
      const db = await getDatabase();

      const [pending, lastSyncedAt, dataMode, databaseBytes] =
        await Promise.all([
          countPendingMutations(db, userId),
          userId ? readLastSyncedAt(db, userId) : Promise.resolve(null),
          userId
            ? readDataMode(db, userId)
            : Promise.resolve<DataMode>("cloud"),
          readDatabaseSize(db),
        ]);

      return { pending, lastSyncedAt, dataMode, databaseBytes };
    },
    refetchOnMount: "always",
  });

  return {
    ...query,
    phase,
    error,
    pending: query.data?.pending ?? 0,
    lastSyncedAt: liveLastSyncedAt ?? query.data?.lastSyncedAt ?? null,
    dataMode: query.data?.dataMode ?? "cloud",
    databaseBytes: query.data?.databaseBytes ?? 0,
  };
}
