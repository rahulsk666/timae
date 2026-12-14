import { addHours, format, startOfDay, startOfHour } from "date-fns";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmptyState } from "@/components/empty-state";
import { ScreenHeader } from "@/components/screen-header";
import { TextField } from "@/components/text-field";
import { appCopy } from "@/lib/appcopy";
import {
  combineDayAndTime,
  formatEventDay,
  formatTime,
  isDayKey,
  isTimeKey,
  todayKey,
  toDayKey,
} from "@/lib/date";
import {
  useCreateEvent,
  useDeleteEvent,
  useUpcomingEvents,
} from "@/modules/calendar/hooks/event.hooks";
import type { CalendarEvent } from "@/modules/calendar/schema/event.types";
import { colors, radius, spacing, typography } from "@/theme";

function nextHourTime() {
  return format(addHours(startOfHour(new Date()), 1), "HH:mm");
}

function groupByDay(events: CalendarEvent[]) {
  const groups = new Map<string, CalendarEvent[]>();

  for (const event of events) {
    const day = toDayKey(new Date(event.startsAt));
    const group = groups.get(day);

    if (group) {
      group.push(event);
    } else {
      groups.set(day, [event]);
    }
  }

  return [...groups.entries()];
}

export default function CalendarScreen() {
  const fromIso = startOfDay(new Date()).toISOString();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayKey);
  const [time, setTime] = useState(nextHourTime);
  const [formError, setFormError] = useState<string | null>(null);

  const eventsQuery = useUpcomingEvents(fromIso);
  const createEvent = useCreateEvent();
  const deleteEvent = useDeleteEvent();

  const handleAdd = () => {
    if (!title.trim()) {
      setFormError(appCopy.calendar.titleError);
      return;
    }

    if (!isDayKey(date)) {
      setFormError(appCopy.calendar.dateError);
      return;
    }

    if (!isTimeKey(time)) {
      setFormError(appCopy.calendar.timeError);
      return;
    }

    const startsAt = combineDayAndTime(date, time);
    const endsAt = addHours(startsAt, 1);

    setFormError(null);
    createEvent.mutate(
      {
        title: title.trim(),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      },
      {
        onSuccess: () => setTitle(""),
      },
    );
  };

  const groups = groupByDay(eventsQuery.data ?? []);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          eyebrow={format(new Date(), "MMMM yyyy")}
          title={appCopy.calendar.title}
          subtitle={appCopy.calendar.subtitle}
        />

        <View style={styles.composer}>
          <Text style={styles.composerTitle}>
            {appCopy.calendar.composerTitle}
          </Text>

          <TextField
            label={appCopy.calendar.eventTitleLabel}
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (formError) {
                setFormError(null);
              }
            }}
            placeholder={appCopy.calendar.eventTitlePlaceholder}
            maxLength={200}
            returnKeyType="done"
          />

          <View style={styles.rowFields}>
            <View style={styles.rowField}>
              <TextField
                label={appCopy.calendar.dateLabel}
                value={date}
                onChangeText={setDate}
                placeholder={appCopy.calendar.datePlaceholder}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="numbers-and-punctuation"
                maxLength={10}
              />
            </View>
            <View style={styles.timeField}>
              <TextField
                label={appCopy.calendar.timeLabel}
                value={time}
                onChangeText={setTime}
                placeholder={appCopy.calendar.timePlaceholder}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>

          {formError ? (
            <Text style={styles.error}>{formError}</Text>
          ) : null}
          {createEvent.isError ? (
            <Text style={styles.error}>{appCopy.calendar.addError}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={createEvent.isPending}
            onPress={handleAdd}
            style={({ pressed }) => [
              styles.addButton,
              createEvent.isPending && styles.addButtonDisabled,
              pressed && styles.addButtonPressed,
            ]}
          >
            {createEvent.isPending ? (
              <ActivityIndicator color={colors.textInverse} size="small" />
            ) : (
              <Text style={styles.addButtonLabel}>
                {appCopy.calendar.addAction}
              </Text>
            )}
          </Pressable>
        </View>

        <View style={styles.upcomingHeader}>
          <Text style={styles.upcomingLabel}>
            {appCopy.calendar.upcomingLabel}
          </Text>
          {deleteEvent.isError ? (
            <Text style={styles.error}>{appCopy.calendar.deleteError}</Text>
          ) : null}
        </View>

        {eventsQuery.isPending ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingLabel}>{appCopy.calendar.loading}</Text>
          </View>
        ) : groups.length === 0 ? (
          <EmptyState
            title={appCopy.calendar.emptyTitle}
            hint={appCopy.calendar.emptyHint}
          />
        ) : (
          <View style={styles.groups}>
            {groups.map(([day, events]) => (
              <View key={day} style={styles.group}>
                <Text style={styles.groupHeading}>{formatEventDay(events[0].startsAt)}</Text>
                <View style={styles.groupEntries}>
                  {events.map((event) => {
                    const sameDay =
                      toDayKey(new Date(event.startsAt)) ===
                      toDayKey(new Date(event.endsAt));

                    return (
                      <View key={event.id} style={styles.eventRow}>
                        <View style={styles.eventTimeColumn}>
                          <Text style={styles.eventTime}>
                            {formatTime(event.startsAt)}
                          </Text>
                          {sameDay ? (
                            <Text style={styles.eventEndTime}>
                              {formatTime(event.endsAt)}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.eventBody}>
                          <Text style={styles.eventTitle}>{event.title}</Text>
                          {event.location ? (
                            <Text style={styles.eventLocation}>
                              {event.location}
                            </Text>
                          ) : null}
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={
                            appCopy.calendar.deleteAccessibilityLabel
                          }
                          hitSlop={spacing[2]}
                          onPress={() => deleteEvent.mutate(event.id)}
                          style={({ pressed }) => [
                            styles.deleteButton,
                            pressed && styles.deleteButtonPressed,
                          ]}
                        >
                          <Text style={styles.deleteGlyph}>×</Text>
                        </Pressable>
                      </View>
                    );
                  })}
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
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing[5],
    gap: spacing[4],
  },
  composerTitle: {
    ...typography.title,
    color: colors.textPrimary,
  },
  rowFields: {
    flexDirection: "row",
    gap: spacing[3],
  },
  rowField: {
    flex: 1,
  },
  timeField: {
    width: 110,
  },
  addButton: {
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addButtonDisabled: {
    opacity: 0.55,
  },
  addButtonPressed: {
    opacity: 0.8,
  },
  addButtonLabel: {
    ...typography.bodyMedium,
    color: colors.textInverse,
  },
  upcomingHeader: {
    gap: spacing[2],
  },
  upcomingLabel: {
    ...typography.label,
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  groups: {
    gap: spacing[6],
  },
  group: {
    gap: spacing[2],
  },
  groupHeading: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  groupEntries: {
    gap: spacing[2],
  },
  eventRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[4],
  },
  eventTimeColumn: {
    width: 64,
  },
  eventTime: {
    ...typography.bodySmallMedium,
    color: colors.primary,
  },
  eventEndTime: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  eventBody: {
    flex: 1,
    gap: spacing[1],
  },
  eventTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  eventLocation: {
    ...typography.bodySmall,
    color: colors.textSecondary,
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
