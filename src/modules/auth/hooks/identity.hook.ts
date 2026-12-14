import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";

import { appCopy } from "@/lib/appcopy";

import type { OAuthProvider } from "../api/auth.api";
import { identityKeys } from "../constants/identity.constants";
import { authRepository } from "../repository/auth.repository";
import { useAuthState } from "./auth.hook";

export function useLinkedProviders() {
  const { userId } = useAuthState();

  const query = useQuery({
    queryKey: identityKeys.linked(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const identities = await authRepository.listIdentities();

      return identities.map((identity) => identity.provider);
    },
    refetchOnMount: "always",
    retry: 1,
  });

  return {
    providers: query.data ?? [],
    isLoading: query.isLoading,
  };
}

function mapLinkError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();

  if (
    normalized.includes("already linked") ||
    normalized.includes("identity exists") ||
    normalized.includes("identity_already_exists")
  ) {
    return appCopy.identities.alreadyLinked;
  }

  if (
    normalized.includes("provider is not enabled") ||
    normalized.includes("unsupported provider")
  ) {
    return appCopy.authErrors.providerUnavailable;
  }

  if (
    normalized.includes("network request failed") ||
    normalized.includes("failed to fetch")
  ) {
    return appCopy.authErrors.serverUnreachable;
  }

  return message || appCopy.identities.linkFailed;
}

/**
 * Connect an additional provider to the signed-in account and refresh
 * the linked list once the browser sheet returns.
 */
export function useLinkProvider() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const link = useCallback(
    async (provider: OAuthProvider) => {
      setIsPending(true);
      setError(null);

      try {
        await authRepository.linkProvider(provider);
        await queryClient.invalidateQueries({
          queryKey: identityKeys.linked(userId),
        });
      } catch (err) {
        setError(mapLinkError(err));
        throw err;
      } finally {
        setIsPending(false);
      }
    },
    [queryClient, userId],
  );

  return { link, isPending, error, clearError };
}
