import { Stack } from "expo-router";

import { colors } from "@/theme";

// The welcome screen is always the entry point of this stack, so a
// redirect into `(auth)` (sign-out, protected launch) lands on it and
// not on the email form.
export const unstable_settings = {
  anchor: "sign-in",
};

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="email" />
    </Stack>
  );
}
