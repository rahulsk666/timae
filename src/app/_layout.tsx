import { useAppFonts } from "@/lib/setup-font";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { colors } from "@/theme";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { View } from "react-native";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { userId, status } = useAuthStore();
  const [fontsLoaded] = useAppFonts();
  if (fontsLoaded) {
    SplashScreen.hideAsync();
  }

  if (!fontsLoaded) {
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
