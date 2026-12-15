import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

import { useAuthStore } from "@/modules/auth/store/auth.store";

const ROUTES = ["/", "/journal", "/calendar"] as const;

type NotificationRoute = (typeof ROUTES)[number];

function isRoute(value: unknown): value is NotificationRoute {
  return (
    typeof value === "string" &&
    (ROUTES as readonly string[]).includes(value)
  );
}

/**
 * Opens the screen named in a tapped notification's `data.url`. Reads the
 * last response too, so a cold launch from a notification lands right.
 */
export function useNotificationRouting() {
  const enteredApp = useAuthStore((state) => state.enteredApp);
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!lastResponse || !enteredApp) {
      return;
    }

    if (
      lastResponse.actionIdentifier !==
      Notifications.DEFAULT_ACTION_IDENTIFIER
    ) {
      return;
    }

    const url = lastResponse.notification.request.content.data?.url;

    if (isRoute(url)) {
      router.push(url);
    }

    Notifications.clearLastNotificationResponseAsync();
  }, [enteredApp, lastResponse]);
}
