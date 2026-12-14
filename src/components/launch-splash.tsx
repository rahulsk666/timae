import { Image } from "expo-image";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { colors } from "@/theme";

const logo = require("../../assets/images/splash-icon.png");

/**
 * The splash asset is a full lockup (mark, wordmark, tagline) with its
 * own warm cream background. Both the native splash and this in-app
 * splash use that exact colour, so the OS hand-off is a fade between
 * two identical frames instead of a flash of a different background.
 */
export const SPLASH_BACKGROUND = "#F3EFE7";

/** Keep in sync with the `imageWidth` of the expo-splash-screen plugin. */
export const SPLASH_LOGO_WIDTH = 200;

export function LaunchSplash() {
  return (
    <View style={styles.container}>
      <Image
        source={logo}
        style={styles.logo}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <ActivityIndicator
        color={colors.primary}
        size="small"
        style={styles.spinner}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SPLASH_BACKGROUND,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: SPLASH_LOGO_WIDTH,
    // The asset is 512x517.
    height: Math.round(SPLASH_LOGO_WIDTH * (517 / 512)),
  },
  // Absolute so the spinner never shifts the logo away from the exact
  // centre the native splash used.
  spinner: {
    position: "absolute",
    bottom: 96,
  },
});
