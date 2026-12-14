import { useQuery } from "@tanstack/react-query";

import { getDatabase } from "@/db";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import {
  countLocalWorkspace,
  type WorkspaceCounts,
} from "@/modules/auth/services/workspace-counts.service";

export const workspaceKeys = {
  guest: (cloudUserId: string | null) =>
    ["workspace", "guest", cloudUserId ?? "none"] as const,
};

/**
 * Guest rows still on the device while an account is signed in. They are
 * hidden from the account views until merged, so Settings offers a
 * recovery action when the count is non-zero.
 */
export function useGuestWorkspace() {
  const { userId } = useAuthState();

  return useQuery<WorkspaceCounts>({
    queryKey: workspaceKeys.guest(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const db = await getDatabase();

      return countLocalWorkspace(db, null);
    },
    refetchOnMount: "always",
  });
}
