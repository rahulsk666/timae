import { useAppFonts } from "@/lib/setup-font";
import { useAuthProvider } from "@/modules/auth/provider/auth.provider";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { colors } from "@/theme";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { View } from "react-native";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useAuthProvider();

  const userId = useAuthStore((state) => state.userId);
  const initialized = useAuthStore((state) => state.initialized);
  const [fontsLoaded] = useAppFonts();

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  // Keep the blank branded view until fonts are ready and the persisted
  // session has been restored, so signed-in users never see a flash of
  // the auth screens.
  if (!fontsLoaded || !initialized) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
        }}
      />
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: colors.background,
        },
      }}
    >
      <Stack.Protected guard={!userId}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!userId}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}
