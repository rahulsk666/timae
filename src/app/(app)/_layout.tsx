import { Redirect, Stack } from "expo-router";

import { useAuthStore } from "@/modules/auth/store/auth.store";
import {
  useNotificationReconcile,
  usePushTokenRegistration,
} from "@/modules/notifications/hooks/notification.hooks";
import { useNotificationRouting } from "@/modules/notifications/hooks/use-notification-routing";

export default function AppLayout() {
  useNotificationReconcile();
  usePushTokenRegistration();
  useNotificationRouting();

  const enteredApp = useAuthStore((state) => state.enteredApp);

  // Sign-out flips `enteredApp` off. Redirecting here as well as in the
  // root guard guarantees the login screen replaces the tabs.
  if (!enteredApp) {
    return <Redirect href="/sign-in" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
