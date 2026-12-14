import { Modal, Linking, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { appCopy } from "@/lib/appcopy";
import { useAppUpdateCheck } from "@/modules/updates/hooks/use-app-update";
import { colors, radius, shadows, spacing, typography } from "@/theme";

/**
 * Blocks or nudges the app when the running build is behind the policy
 * in `app_releases`. A required update has no dismiss action; an
 * optional one is shown once per release and can be postponed.
 */
export function UpdateGate() {
  const { status, release, dismiss } = useAppUpdateCheck();

  if (status === "none" || !release) {
    return null;
  }

  const required = status === "required";

  const openStore = () => {
    void Linking.openURL(release.store_url).catch(() => {
      // If the store cannot open there is nothing more to offer; the
      // prompt stays so a required update is not silently skipped.
    });
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={required ? undefined : dismiss}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>
            {required
              ? appCopy.updates.requiredTitle
              : appCopy.updates.availableTitle}
          </Text>
          <Text style={styles.body}>
            {required
              ? release.force_message ?? appCopy.updates.requiredBody
              : release.update_message ?? appCopy.updates.availableBody}
          </Text>

          <View style={styles.actions}>
            <Button title={appCopy.updates.updateAction} onPress={openStore} />
            {!required ? (
              <Button
                title={appCopy.updates.laterAction}
                variant="secondary"
                onPress={dismiss}
              />
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(41, 40, 36, 0.36)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing[5],
  },
  card: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing[6],
    gap: spacing[4],
    ...shadows.soft,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
  },
  actions: {
    gap: spacing[2],
  },
});
