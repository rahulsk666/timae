import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { appCopy } from "@/lib/appcopy";
import type { OAuthProvider } from "@/modules/auth/api/auth.api";
import { useProviderSignIn } from "@/modules/auth/hooks/auth.hook";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { colors, radius, spacing, typography } from "@/theme";

const logo = require("../../../assets/images/splash-icon.png");

type PendingMethod = OAuthProvider;

type MethodButtonProps = {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: "primary" | "surface" | "dark";
  iconColor: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
};

function MethodButton({
  label,
  icon,
  tone,
  iconColor,
  loading,
  disabled,
  onPress,
}: MethodButtonProps) {
  const labelColor = tone === "dark" ? colors.textInverse : colors.textPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy: loading }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.method,
        tone === "primary" && styles.methodPrimary,
        tone === "surface" && styles.methodSurface,
        tone === "dark" && styles.methodDark,
        disabled && styles.methodDisabled,
        pressed && styles.methodPressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} size="small" />
      ) : (
        <>
          <View
            style={[
              styles.methodIcon,
              tone === "primary" && styles.methodIconOnPrimary,
            ]}
          >
            <Ionicons name={icon} size={19} color={iconColor} />
          </View>
          <Text style={[styles.methodLabel, { color: labelColor }]}>
            {label}
          </Text>
          <View style={styles.methodSpacer} />
        </>
      )}
    </Pressable>
  );
}

export default function SignInScreen() {
  const router = useRouter();
  const enteredApp = useAuthStore((state) => state.enteredApp);
  // Whether the app was already open when this screen appeared. True when
  // an existing account reopens sign-in from Settings, false on a cold
  // launch.
  const enteredBefore = useRef(enteredApp);

  const [pending, setPending] = useState<PendingMethod | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [awaitingEnter, setAwaitingEnter] = useState(false);

  const providerSignIn = useProviderSignIn();
  const error = localError ?? providerSignIn.error;
  const isBusy = pending !== null;

  // The store flips `enteredApp` once auth succeeds. Navigating in an
  // effect (instead of inline) keeps the screen mounted until the
  // session is written.
  useEffect(() => {
    if (!awaitingEnter || !enteredApp) {
      return;
    }

    if (enteredBefore.current) {
      // Already inside the app: drop the auth screens and return.
      router.dismissAll();
      return;
    }

    router.replace("/");
  }, [awaitingEnter, enteredApp, router]);

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const handleProvider = async (provider: OAuthProvider) => {
    if (isBusy) return;

    setLocalError(null);
    providerSignIn.clearError();
    setPending(provider);

    try {
      const result = await providerSignIn.signInWithProvider(provider);

      if (result) {
        setAwaitingEnter(true);
      }
    } catch {
      // The hook exposes a mapped message in its error state.
    } finally {
      setPending(null);
    }
  };

  const handleEmail = () => {
    if (isBusy) return;

    setLocalError(null);
    providerSignIn.clearError();
    router.push("/email");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {enteredApp ? (
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={appCopy.auth.close}
              disabled={isBusy}
              hitSlop={spacing[3]}
              onPress={close}
              style={styles.closeButton}
            >
              <Ionicons
                name="close"
                size={22}
                color={colors.textSecondary}
              />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.brand}>
          <View style={styles.logoShell}>
            <Image
              source={logo}
              style={styles.logo}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
          </View>
        </View>

        <View style={styles.welcome}>
          <Text style={styles.welcomeTitle}>{appCopy.auth.welcomeTitle}</Text>
          <Text style={styles.welcomeSubtitle}>
            {appCopy.auth.welcomeSubtitle}
          </Text>
        </View>

        {error ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.methods}>
          {Platform.OS === "ios" ? (
            <MethodButton
              label={appCopy.auth.continueWithApple}
              icon="logo-apple"
              tone="dark"
              iconColor={colors.textInverse}
              loading={pending === "apple"}
              disabled={isBusy}
              onPress={() => handleProvider("apple")}
            />
          ) : null}

          <MethodButton
            label={appCopy.auth.continueWithGoogle}
            icon="logo-google"
            tone="surface"
            iconColor="#4285F4"
            loading={pending === "google"}
            disabled={isBusy}
            onPress={() => handleProvider("google")}
          />

          <MethodButton
            label={appCopy.auth.continueWithEmail}
            icon="mail-outline"
            tone="primary"
            iconColor={colors.textInverse}
            loading={false}
            disabled={isBusy}
            onPress={handleEmail}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: spacing[6],
    paddingTop: spacing[4],
    paddingBottom: spacing[8],
    gap: spacing[7],
  },
  topBar: {
    position: "absolute",
    top: spacing[4],
    right: spacing[5],
    zIndex: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
    backgroundColor: colors.surfaceSubtle,
  },
  brand: {
    alignItems: "center",
  },
  logoShell: {
    width: 184,
    height: 186,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: "#F3EFE7",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  welcome: {
    gap: spacing[2],
  },
  welcomeTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  welcomeSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  banner: {
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    marginTop: -spacing[3],
  },
  bannerText: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
  methods: {
    gap: spacing[3],
  },
  method: {
    height: 54,
    borderRadius: radius.lg,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing[4],
    gap: spacing[3],
  },
  methodPrimary: {
    backgroundColor: colors.primary,
  },
  methodSurface: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  methodDark: {
    backgroundColor: colors.textPrimary,
  },
  methodDisabled: {
    opacity: 0.55,
  },
  methodPressed: {
    opacity: 0.82,
  },
  methodIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSubtle,
  },
  methodIconOnPrimary: {
    backgroundColor: "rgba(251, 250, 247, 0.18)",
  },
  methodLabel: {
    ...typography.bodyMedium,
  },
  methodSpacer: {
    width: 30,
  },
});
