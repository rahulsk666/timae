import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState } from "@/components/empty-state";
import { ScreenHeader } from "@/components/screen-header";
import { appCopy } from "@/lib/appcopy";
import {
  formatDayHeading,
  formatLongDate,
  formatTime,
  toDayKey,
} from "@/lib/date";
import {
  useCreateJournalEntry,
  useDeleteJournalEntry,
  useRecentJournalEntries,
} from "@/modules/journal/hooks/journal.hooks";
import { createJournalEntrySchema } from "@/modules/journal/schema/journal.schema";
import type { JournalEntry } from "@/modules/journal/schema/journal.types";
import { colors, radius, spacing, typography } from "@/theme";

type DayGroup = {
  day: string;
  entries: JournalEntry[];
};

function groupEntriesByDay(entries: JournalEntry[]): DayGroup[] {
  const groups: DayGroup[] = [];

  for (const entry of entries) {
    const day = toDayKey(new Date(entry.occurredAt));
    const current = groups[groups.length - 1];

    if (current?.day === day) {
      current.entries.push(entry);
    } else {
      groups.push({ day, entries: [entry] });
    }
  }

  return groups;
}

export default function JournalScreen() {
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const entriesQuery = useRecentJournalEntries();
  const createEntry = useCreateJournalEntry();
  const deleteEntry = useDeleteJournalEntry();

  const handleAdd = () => {
    const parsed = createJournalEntrySchema.safeParse({ content });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? appCopy.journal.addError,
      );
      return;
    }

    setFormError(null);
    createEntry.mutate(parsed.data, {
      onSuccess: () => setContent(""),
    });
  };

  const groups = groupEntriesByDay(entriesQuery.data ?? []);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          eyebrow={formatLongDate()}
          title={appCopy.journal.title}
          subtitle={appCopy.journal.subtitle}
        />

        <View style={styles.composer}>
          <TextInput
            value={content}
            onChangeText={(value) => {
              setContent(value);
              if (formError) {
                setFormError(null);
              }
            }}
            placeholder={appCopy.journal.placeholder}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.primary}
            multiline
            textAlignVertical="top"
            maxLength={20000}
            style={styles.composerInput}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!content.trim() || createEntry.isPending}
            onPress={handleAdd}
            style={({ pressed }) => [
              styles.saveButton,
              (!content.trim() || createEntry.isPending) &&
                styles.saveButtonDisabled,
              pressed && styles.saveButtonPressed,
            ]}
          >
            {createEntry.isPending ? (
              <ActivityIndicator color={colors.textInverse} size="small" />
            ) : (
              <Text style={styles.saveButtonLabel}>
                {appCopy.journal.addAction}
              </Text>
            )}
          </Pressable>
        </View>

        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        {createEntry.isError ? (
          <Text style={styles.error}>{appCopy.journal.addError}</Text>
        ) : null}
        {deleteEntry.isError ? (
          <Text style={styles.error}>{appCopy.journal.deleteError}</Text>
        ) : null}

        {entriesQuery.isPending ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingLabel}>{appCopy.journal.loading}</Text>
          </View>
        ) : groups.length === 0 ? (
          <EmptyState
            title={appCopy.journal.emptyTitle}
            hint={appCopy.journal.emptyHint}
          />
        ) : (
          <View style={styles.groups}>
            {groups.map((group) => (
              <View key={group.day} style={styles.group}>
                <Text style={styles.groupHeading}>
                  {formatDayHeading(group.day)}
                </Text>
                <View style={styles.groupEntries}>
                  {group.entries.map((entry) => (
                    <View key={entry.id} style={styles.entry}>
                      <View style={styles.entryHeader}>
                        <Text style={styles.entryTime}>
                          {formatTime(entry.occurredAt)}
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            appCopy.journal.deleteAccessibilityLabel
                          }
                          hitSlop={spacing[2]}
                          onPress={() => deleteEntry.mutate(entry.id)}
                          style={({ pressed }) => [
                            styles.deleteButton,
                            pressed && styles.deleteButtonPressed,
                          ]}
                        >
                          <Text style={styles.deleteGlyph}>×</Text>
                        </Pressable>
                      </View>
                      <Text style={styles.entryContent}>{entry.content}</Text>
                      {entry.tags.length > 0 ? (
                        <View style={styles.tags}>
                          {entry.tags.map((tag) => (
                            <View key={tag} style={styles.tag}>
                              <Text style={styles.tagLabel}>{tag}</Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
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
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[10],
    gap: spacing[5],
  },
  composer: {
    gap: spacing[2],
  },
  composerInput: {
    minHeight: 118,
    ...typography.body,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  saveButton: {
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    opacity: 0.45,
  },
  saveButtonPressed: {
    opacity: 0.8,
  },
  saveButtonLabel: {
    ...typography.bodyMedium,
    color: colors.textInverse,
  },
  groups: {
    gap: spacing[6],
  },
  group: {
    gap: spacing[2],
  },
  groupHeading: {
    ...typography.label,
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  groupEntries: {
    gap: spacing[2],
  },
  entry: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing[4],
    gap: spacing[2],
  },
  entryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  entryTime: {
    ...typography.captionMedium,
    color: colors.textTertiary,
  },
  entryContent: {
    ...typography.body,
    color: colors.textPrimary,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
  },
  tag: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: 2,
  },
  tagLabel: {
    ...typography.captionMedium,
    color: colors.primary,
  },
  deleteButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  deleteButtonPressed: {
    backgroundColor: colors.dangerSoft,
  },
  deleteGlyph: {
    ...typography.h3,
    color: colors.textTertiary,
    lineHeight: 24,
  },
  loading: {
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[8],
  },
  loadingLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
});
