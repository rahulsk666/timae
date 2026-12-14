import { Modal, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/button";
import { appCopy } from "@/lib/appcopy";
import { useMergeStore } from "@/modules/auth/store/merge.store";
import type { WorkspaceCounts } from "@/modules/auth/services/workspace-counts.service";
import { colors, radius, shadows, spacing, typography } from "@/theme";

function Counts({
  label,
  counts,
}: {
  label: string;
  counts: WorkspaceCounts;
}) {
  const items = [
    { key: "todos", value: counts.todos, label: appCopy.merge.todos },
    { key: "journal", value: counts.journal, label: appCopy.merge.journal },
    { key: "events", value: counts.events, label: appCopy.merge.events },
  ];

  return (
    <View style={styles.countsBlock}>
      <Text style={styles.countsLabel}>{label}</Text>
      <View style={styles.countsRow}>
        {items.map((item) => (
          <View key={item.key} style={styles.countItem}>
            <Text style={styles.countValue}>{item.value}</Text>
            <Text style={styles.countName}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Blocks the app after a guest signs in until they decide whether their
 * local rows should be uploaded. Mounted once at the root so it can
 * appear over whichever screen started the sign-in.
 */
export function MergePrompt() {
  const request = useMergeStore((state) => state.request);
  const decide = useMergeStore((state) => state.decide);

  if (!request) {
    return null;
  }

  const emptyCloud = request.cloud !== null && request.cloud.total === 0;
  const offline = request.cloud === null;

  const title = offline
    ? appCopy.merge.offlineTitle
    : emptyCloud
      ? appCopy.merge.emptyTitle
      : appCopy.merge.existingTitle;

  const body = offline
    ? appCopy.merge.offlineBody
    : emptyCloud
      ? appCopy.merge.emptyBody
      : appCopy.merge.existingBody;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => decide("cancel")}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>

          <View style={styles.comparison}>
            <Counts label={appCopy.merge.localLabel} counts={request.local} />
            {request.cloud ? (
              <Counts label={appCopy.merge.cloudLabel} counts={request.cloud} />
            ) : null}
          </View>

          <View style={styles.actions}>
            <Button
              title={
                emptyCloud
                  ? appCopy.merge.backUp
                  : offline
                    ? appCopy.merge.mergeOffline
                    : appCopy.merge.merge
              }
              onPress={() => decide("merge")}
            />
            {request.cloud && !emptyCloud ? (
              <Button
                title={appCopy.merge.cloudOnly}
                variant="secondary"
                onPress={() => decide("cloud")}
              />
            ) : null}
            <Button
              title={
                emptyCloud ? appCopy.merge.notNow : appCopy.merge.cancel
              }
              variant="secondary"
              onPress={() => decide(emptyCloud ? "cloud" : "cancel")}
            />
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
  comparison: {
    gap: spacing[3],
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radius.lg,
    padding: spacing[4],
  },
  countsBlock: {
    gap: spacing[2],
  },
  countsLabel: {
    ...typography.label,
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  countsRow: {
    flexDirection: "row",
    gap: spacing[4],
  },
  countItem: {
    flex: 1,
    gap: 2,
  },
  countValue: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  countName: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  actions: {
    gap: spacing[2],
  },
});
