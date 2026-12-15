import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { appCopy } from "@/lib/appcopy";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";

import {
  createAvatarSignedUrl,
  deleteAvatar,
  fetchProfile,
  updateProfile,
  uploadAvatar,
  type Profile,
} from "../api/profile.api";
import { profileKeys } from "../constants/profile.constants";
import type { ProfileInput } from "../schema/profile.schema";
import {
  readCachedProfile,
  writeCachedProfile,
} from "../services/profile-cache.service";

/**
 * Cloud first, local snapshot second: a failed fetch falls back to the
 * last profile cached in `app_settings` instead of showing an error.
 */
async function loadProfile(userId: string) {
  try {
    const profile = await fetchProfile(userId);

    await writeCachedProfile(userId, profile).catch(() => {
      // A cache write is best effort; the fresh value still renders.
    });

    return profile;
  } catch (error) {
    const cached = await readCachedProfile(userId).catch(() => null);

    if (cached) {
      return cached;
    }

    throw error;
  }
}

export function useProfile() {
  const { userId } = useAuthState();

  return useQuery({
    queryKey: profileKeys.me(userId),
    enabled: userId !== null,
    queryFn: () => loadProfile(userId!),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** Turn raw Supabase errors into messages worth showing. */
function mapProfileError(
  error: unknown,
  fallback: string = appCopy.profile.saveFailed,
) {
  const message = error instanceof Error ? error.message : "";
  const code = (error as { code?: string } | null)?.code;

  if (code === "23505" || message.includes("profiles_username_key")) {
    return appCopy.profile.usernameTaken;
  }

  if (
    message.includes("Network request failed") ||
    message.includes("Failed to fetch")
  ) {
    return appCopy.profile.offline;
  }

  return message || fallback;
}

export function useUpdateProfile() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (input: ProfileInput) => {
      if (!userId) {
        throw new Error(appCopy.profile.signedOut);
      }

      const profile = await updateProfile(userId, {
        display_name: input.displayName || null,
        username: input.username || null,
        bio: input.bio || null,
      });

      await writeCachedProfile(userId, profile).catch(() => {
        // The cloud copy is saved; the snapshot refreshes next launch.
      });

      return profile;
    },
    onSuccess: (profile) => {
      if (userId) {
        queryClient.setQueryData(profileKeys.me(userId), profile);
      }
    },
  });

  return {
    save: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error ? mapProfileError(mutation.error) : null,
    clearError: mutation.reset,
  };
}

export type AvatarChange =
  | { type: "upload"; bytes: ArrayBuffer }
  | { type: "remove" };

/**
 * Replaces or removes the avatar. The current path comes from the cached
 * profile so the old object can be deleted after the swap.
 */
export function useUpdateAvatar() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (change: AvatarChange) => {
      if (!userId) {
        throw new Error(appCopy.profile.signedOut);
      }

      const previousPath =
        queryClient.getQueryData<Profile>(profileKeys.me(userId))
          ?.avatar_path ?? null;

      const profile =
        change.type === "upload"
          ? await uploadAvatar(userId, change.bytes, previousPath)
          : await deleteAvatar(userId, previousPath);

      await writeCachedProfile(userId, profile).catch(() => {
        // The cloud copy is saved; the snapshot refreshes next launch.
      });

      return profile;
    },
    onSuccess: (profile) => {
      if (userId) {
        queryClient.setQueryData(profileKeys.me(userId), profile);
      }
    },
  });

  return {
    change: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error
      ? mapProfileError(mutation.error, appCopy.profile.avatarFailed)
      : null,
    clearError: mutation.reset,
  };
}

/** Signed URL for the avatar at `path`, cached until shortly before expiry. */
export function useAvatarUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: profileKeys.avatar(path ?? null),
    enabled: Boolean(path),
    queryFn: async () => (path ? createAvatarSignedUrl(path) : null),
    staleTime: 50 * 60_000,
    retry: 1,
  });
}
