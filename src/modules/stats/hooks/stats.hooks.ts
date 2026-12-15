import { useQuery } from "@tanstack/react-query";

import { useAuthState } from "@/modules/auth/hooks/auth.hook";

import { fetchStats } from "../api/stats.api";
import { statsKeys } from "../constants/stats.constants";

export function useStats() {
  const { userId } = useAuthState();

  return useQuery({
    queryKey: statsKeys.me(userId),
    enabled: userId !== null,
    queryFn: fetchStats,
    staleTime: 60_000,
    retry: 1,
  });
}
