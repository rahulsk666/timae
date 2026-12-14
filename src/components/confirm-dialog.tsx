import { Modal, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { colors, radius, shadows, spacing, typography } from "@/theme";

export type ConfirmDialogAction = {
  label: string;
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  onPress: () => void;
};

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  body: string;
  actions: ConfirmDialogAction[];
  onClose: () => void;
};

/** Small blocking confirmation used for destructive Settings actions. */
export function ConfirmDialog({
  visible,
  title,
  body,
  actions,
  onClose,
}: ConfirmDialogProps) {
  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>

          <View style={styles.actions}>
            {actions.map((action) => (
              <Button
                key={action.label}
                title={action.label}
                variant={action.variant ?? "secondary"}
                loading={action.loading}
                disabled={actions.some((item) => item.loading)}
                onPress={action.onPress}
              />
            ))}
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
