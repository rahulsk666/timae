import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { appCopy } from "@/lib/appcopy";
import { useAuthState, useSignOut } from "@/modules/auth/hooks/auth.hook";
import { colors, radius, spacing, typography } from "@/theme";

export default function DashboardScreen() {
  const { email } = useAuthState();
  const { signOut, isPending: isSigningOut, error } = useSignOut();

  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const handleSignOut = async () => {
    try {
      // The auth listener clears the store and the root layout's
      // Stack.Protected guard swaps (app) back to (auth).
      await signOut();
    } catch {
      // Error is surfaced below via the hook's error state.
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.date}>{today}</Text>
          <Text style={styles.title}>{appCopy.dashboard.title}</Text>
          <Text style={styles.subtitle}>{appCopy.dashboard.subtitle}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>{appCopy.dashboard.signedInAs}</Text>
          <Text style={styles.cardValue}>
            {email ?? appCopy.dashboard.noEmail}
          </Text>
          <Text style={styles.cardHint}>{appCopy.dashboard.emptyHint}</Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button
          title={appCopy.dashboard.signOut}
          variant="secondary"
          onPress={handleSignOut}
          loading={isSigningOut}
          disabled={isSigningOut}
        />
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
    paddingHorizontal: spacing[6],
    paddingVertical: spacing[6],
    gap: spacing[6],
  },
  header: {
    gap: spacing[1],
  },
  date: {
    ...typography.label,
    color: colors.textTertiary,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing[5],
    gap: spacing[2],
  },
  cardLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  cardValue: {
    ...typography.title,
    color: colors.textPrimary,
  },
  cardHint: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
});
