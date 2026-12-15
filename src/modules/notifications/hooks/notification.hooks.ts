import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect } from "react";

import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import { useSyncOverview } from "@/sync/hooks";

import { notificationKeys } from "../constants/notification.constants";
import {
  reconcileLocalNotifications,
  getNotificationPermission,
  requestNotificationPermission,
} from "../services/notification.service";
import {
  readNotificationPrefs,
  writeNotificationPrefs,
  type NotificationPrefs,
} from "../services/notification-prefs.service";
import { syncPushToken } from "../services/push-token.service";

/** Per-account notification preferences from `app_settings`. */
export function useNotificationPrefs() {
  const { userId } = useAuthState();

  return useQuery({
    queryKey: notificationKeys.prefs(userId),
    enabled: userId !== null,
    queryFn: () => readNotificationPrefs(userId!),
    staleTime: 60_000,
  });
}

export function useUpdateNotificationPrefs() {
  const { userId } = useAuthState();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (patch: Partial<NotificationPrefs>) => {
      if (!userId) {
        throw new Error("Not signed in");
      }

      const current = await readNotificationPrefs(userId);
      const next = { ...current, ...patch };

      await writeNotificationPrefs(userId, next);

      return { userId, prefs: next };
    },
    onSuccess: ({ userId: id, prefs }) => {
      queryClient.setQueryData(notificationKeys.prefs(id), prefs);
      void reconcileLocalNotifications(id);
    },
  });
}

/** Current OS permission, plus an explicit request action. */
export function useNotificationPermission() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: notificationKeys.permission,
    queryFn: getNotificationPermission,
    staleTime: 30_000,
  });

  const request = useCallback(async () => {
    const next = await requestNotificationPermission().catch(
      () => null,
    );

    if (next) {
      queryClient.setQueryData(notificationKeys.permission, next);
    }

    return next;
  }, [queryClient]);

  return {
    permission: query.data ?? null,
    request,
  };
}

/**
 * Keeps this install's Expo push token registered while signed in to a
 * Cloud-mode account. Device-only accounts never upload anything.
 */
export function usePushTokenRegistration() {
  const { userId } = useAuthState();
  const overview = useSyncOverview();

  useEffect(() => {
    if (!userId || overview.isPending || overview.dataMode === "device") {
      return;
    }

    void syncPushToken(userId).catch(() => {
      // Push is optional; local notifications still work.
    });

    const subscription = Notifications.addPushTokenListener(() => {
      void syncPushToken(userId).catch(() => {
        // Retried on the next app entry.
      });
    });

    return () => subscription.remove();
  }, [overview.dataMode, overview.isPending, userId]);
}

/** Rebuild scheduled notifications when the account enters the app. */
export function useNotificationReconcile() {
  const { userId } = useAuthState();

  useEffect(() => {
    if (!userId) {
      return;
    }

    void reconcileLocalNotifications(userId);
  }, [userId]);
}
