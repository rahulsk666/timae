import { Stack } from "expo-router";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";

import { LaunchSplash } from "@/components/launch-splash";
import { MergePrompt } from "@/components/merge-prompt";
import { UpdateGate } from "@/components/update-gate";
import { appCopy } from "@/lib/appcopy";
import { useAppFonts } from "@/lib/setup-font";
import { useAuthProvider } from "@/modules/auth/provider/auth.provider";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useLocalDatabase } from "@/providers/database.provider";
import { AppQueryProvider } from "@/providers/query.provider";
import { colors, spacing, typography } from "@/theme";

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 250 });

// Event reminders are local notifications; show them while the app is
// open too, without sound or badge changes.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export default function RootLayout() {
  useAuthProvider();

  const initialized = useAuthStore((state) => state.initialized);
  const enteredApp = useAuthStore((state) => state.enteredApp);
  const [fontsLoaded] = useAppFonts();
  const database = useLocalDatabase();

  const ready = fontsLoaded && initialized && database.ready;

  // Hide the native splash as soon as this JS screen has painted. The
  // in-app splash uses the same artwork and background colour, so the
  // hand-off is a seamless fade while fonts, SQLite and the restored
  // session finish loading.
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  if (database.error) {
    return (
      <View style={styles.errorScreen}>
        <Text style={styles.errorTitle}>{appCopy.brand.name}</Text>
        <Text style={styles.errorBody}>
          {appCopy.startupErrors.localDatabase}
        </Text>
      </View>
    );
  }

  // Keep the branded splash until fonts, the local schema, and the
  // persisted session are ready, so the first frame is never a flash of
  // the wrong state.
  if (!ready) {
    return <LaunchSplash />;
  }

  return (
    <AppQueryProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: colors.background,
          },
        }}
      >
        <Stack.Protected guard={enteredApp} redirectTo="(auth)">
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Screen name="(auth)" />
      </Stack>
      <MergePrompt />
      <UpdateGate />
    </AppQueryProvider>
  );
}

const styles = StyleSheet.create({
  errorScreen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    gap: spacing[3],
  },
  errorTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  errorBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: "center",
  },
});
