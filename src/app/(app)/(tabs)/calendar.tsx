import {
  addDays,
  addHours,
  endOfDay,
  format,
  parseISO,
  startOfDay,
  startOfHour,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { ScreenHeader } from "@/components/screen-header";
import { TextField } from "@/components/text-field";
import { appCopy } from "@/lib/appcopy";
import {
  combineDayAndTime,
  formatTime,
  isDayKey,
  isTimeKey,
  toDayKey,
  todayKey,
} from "@/lib/date";
import { CalendarPicker } from "@/modules/calendar/components/calendar-picker";
import { MonthGrid } from "@/modules/calendar/components/month-grid";
import {
  useCalendarPermission,
  useDeviceCalendars,
  useDeviceMonthEvents,
  useRequestCalendarPermission,
  useToggleDeviceCalendar,
} from "@/modules/calendar/hooks/device-calendar.hooks";
import {
  useCreateEvent,
  useDeleteEvent,
  useEventsInRange,
} from "@/modules/calendar/hooks/event.hooks";
import type { CalendarEvent } from "@/modules/calendar/schema/event.types";
import type { DeviceEvent } from "@/modules/calendar/services/device-calendar.service";
import { colors, radius, spacing, typography } from "@/theme";

type AgendaItem = {
  key: string;
  kind: "timae" | "device";
  title: string;
  location: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  color: string | null;
};

function nextHourTime() {
  return format(addHours(startOfHour(new Date()), 1), "HH:mm");
}

/** Every local day a (possibly multi-day) event touches, capped. */
function dayKeysBetween(startIso: string, endIso: string) {
  const keys: string[] = [];
  // An event ending exactly at midnight (all-day events do) belongs to
  // the previous day, not the next one.
  const last = startOfDay(new Date(parseISO(endIso).getTime() - 1));

  for (
    let cursor = startOfDay(parseISO(startIso));
    cursor <= last && keys.length < 366;
    cursor = addDays(cursor, 1)
  ) {
    keys.push(toDayKey(cursor));
  }

  return keys;
}

function toAgendaItem(event: CalendarEvent): AgendaItem {
  return {
    key: event.id,
    kind: "timae",
    title: event.title,
    location: event.location,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    allDay: event.allDay,
    color: null,
  };
}

function toDeviceAgendaItem(
  event: DeviceEvent,
  color: string | null,
): AgendaItem {
  return {
    key: event.id,
    kind: "device",
    title: event.title || "(No title)",
    location: event.location,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    allDay: event.allDay,
    color,
  };
}

export default function CalendarScreen() {
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(new Date()),
  );
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [introDismissed, setIntroDismissed] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const [time, setTime] = useState(nextHourTime);
  const [formError, setFormError] = useState<string | null>(null);

  // The composer starts on the selected day until the person edits it.
  const date = dateDraft ?? selectedDay;

  const permission = useCalendarPermission();
  const requestPermission = useRequestCalendarPermission();
  const permissionState = permission.data;

  const calendarsQuery = useDeviceCalendars(permissionState === "granted");
  const calendars = useMemo(
    () => calendarsQuery.data ?? [],
    [calendarsQuery.data],
  );
  const selectedCalendars = useMemo(
    () => calendars.filter((calendar) => calendar.selected),
    [calendars],
  );
  const calendarColors = useMemo(
    () => new Map(calendars.map((calendar) => [calendar.id, calendar.color])),
    [calendars],
  );

  // The grid shows a few days of the neighbouring months, so the
  // queries cover the whole visible grid, not just the month.
  const gridStart = startOfWeek(startOfMonth(visibleMonth), {
    weekStartsOn: 0,
  });
  const rangeStartIso = startOfDay(gridStart).toISOString();
  const rangeEndIso = endOfDay(addDays(gridStart, 41)).toISOString();

  const deviceEnabled =
    permissionState === "granted" && selectedCalendars.length > 0;

  const deviceMonth = useDeviceMonthEvents(
    rangeStartIso,
    rangeEndIso,
    deviceEnabled,
  );
  const timaeMonth = useEventsInRange(rangeStartIso, rangeEndIso);

  const createEvent = useCreateEvent();
  const deleteEvent = useDeleteEvent();
  const toggleCalendar = useToggleDeviceCalendar();

  const deviceEvents = useMemo(() => {
    const selectedIds = new Set(
      selectedCalendars.map((calendar) => calendar.id),
    );

    return (deviceMonth.data ?? []).filter((event) =>
      selectedIds.has(event.calendarId),
    );
  }, [deviceMonth.data, selectedCalendars]);

  const eventDays = useMemo(() => {
    const days = new Set<string>();

    for (const event of timaeMonth.data ?? []) {
      for (const key of dayKeysBetween(event.startsAt, event.endsAt)) {
        days.add(key);
      }
    }

    for (const event of deviceEvents) {
      for (const key of dayKeysBetween(event.startsAt, event.endsAt)) {
        days.add(key);
      }
    }

    return days;
  }, [deviceEvents, timaeMonth.data]);

  const dayStartIso = startOfDay(parseISO(selectedDay)).toISOString();
  const dayEndIso = endOfDay(parseISO(selectedDay)).toISOString();

  const agenda = useMemo(() => {
    const overlaps = (startsAt: string, endsAt: string) =>
      startsAt < dayEndIso && endsAt > dayStartIso;

    const items: AgendaItem[] = [];

    for (const event of timaeMonth.data ?? []) {
      if (overlaps(event.startsAt, event.endsAt)) {
        items.push(toAgendaItem(event));
      }
    }

    for (const event of deviceEvents) {
      if (overlaps(event.startsAt, event.endsAt)) {
        items.push(
          toDeviceAgendaItem(event, calendarColors.get(event.calendarId) ?? null),
        );
      }
    }

    return items.sort(
      (a, b) =>
        Number(b.allDay) - Number(a.allDay) ||
        a.startsAt.localeCompare(b.startsAt),
    );
  }, [calendarColors, dayEndIso, dayStartIso, deviceEvents, timaeMonth.data]);

  const selectDay = (day: string) => {
    setSelectedDay(day);
    setDateDraft(null);
  };

  const handleChangeMonth = (month: Date) => {
    const next = startOfMonth(month);
    const today = new Date();

    setVisibleMonth(next);
    selectDay(
      next.getFullYear() === today.getFullYear() &&
        next.getMonth() === today.getMonth()
        ? todayKey()
        : toDayKey(next),
    );
  };

  const handleToday = () => {
    setVisibleMonth(startOfMonth(new Date()));
    selectDay(todayKey());
  };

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

  const renderDeviceSection = () => {
    if (permission.isPending) {
      return null;
    }

    if (permissionState === "granted") {
      return (
        <View style={styles.deviceBlock}>
          <View style={styles.deviceRow}>
            <Text style={styles.deviceSummary}>
              {appCopy.calendar.calendarsSummary(calendars.length)}
            </Text>
            <Button
              title={appCopy.calendar.chooseCalendarsAction}
              variant="secondary"
              onPress={() => setPickerOpen(true)}
            />
          </View>
          {calendarsQuery.isError ? (
            <Text style={styles.error}>
              {appCopy.calendar.permissionError}
            </Text>
          ) : null}
        </View>
      );
    }

    if (permissionState === "denied") {
      return (
        <View style={styles.deviceCard}>
          <Text style={styles.deviceTitle}>
            {appCopy.calendar.deniedTitle}
          </Text>
          <Text style={styles.deviceBody}>{appCopy.calendar.deniedBody}</Text>
          <Button
            title={appCopy.calendar.openSettingsAction}
            variant="secondary"
            onPress={() => Linking.openSettings()}
          />
        </View>
      );
    }

    if (permissionState === "undetermined" && !introDismissed) {
      return (
        <View style={styles.deviceCard}>
          <Text style={styles.deviceTitle}>
            {appCopy.calendar.deviceIntroTitle}
          </Text>
          <Text style={styles.deviceBody}>{appCopy.calendar.deviceIntroBody}</Text>
          {requestPermission.isError ? (
            <Text style={styles.error}>{appCopy.calendar.permissionError}</Text>
          ) : null}
          <View style={styles.deviceActions}>
            <Button
              title={appCopy.calendar.allowAccessAction}
              loading={requestPermission.isPending}
              onPress={() => requestPermission.mutate()}
              style={styles.flexButton}
            />
            <Button
              title={appCopy.calendar.notNowAction}
              variant="secondary"
              onPress={() => setIntroDismissed(true)}
              style={styles.flexButton}
            />
          </View>
        </View>
      );
    }

    if (permissionState === "unavailable") {
      return (
        <Text style={styles.deviceHint}>
          {appCopy.calendar.unavailableHint}
        </Text>
      );
    }

    return null;
  };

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

        <MonthGrid
          month={visibleMonth}
          selectedDay={selectedDay}
          eventDays={eventDays}
          onSelectDay={selectDay}
          onChangeMonth={handleChangeMonth}
          onToday={handleToday}
          labels={{
            prev: appCopy.calendar.prevMonth,
            next: appCopy.calendar.nextMonth,
            today: appCopy.calendar.todayAction,
          }}
        />

        {renderDeviceSection()}

        <View style={styles.agendaHeader}>
          <Text style={styles.sectionLabel}>
            {appCopy.calendar.dayAgendaLabel}
          </Text>
          <Text style={styles.agendaDay}>
            {format(parseISO(selectedDay), "EEEE, MMM d")}
          </Text>
        </View>

        {agenda.length === 0 ? (
          <EmptyState
            title={appCopy.calendar.dayEmptyTitle}
            hint={appCopy.calendar.dayEmpty}
          />
        ) : (
          <View style={styles.agendaList}>
            {agenda.map((item) => {
              const sameDay =
                toDayKey(new Date(item.startsAt)) ===
                toDayKey(new Date(item.endsAt));

              return (
                <View key={`${item.kind}:${item.key}`} style={styles.eventRow}>
                  <View style={styles.eventTimeColumn}>
                    {item.allDay ? (
                      <Text style={styles.allDayLabel}>All day</Text>
                    ) : (
                      <>
                        <Text style={styles.eventTime}>
                          {formatTime(item.startsAt)}
                        </Text>
                        {sameDay ? (
                          <Text style={styles.eventEndTime}>
                            {formatTime(item.endsAt)}
                          </Text>
                        ) : null}
                      </>
                    )}
                  </View>

                  <View style={styles.eventBody}>
                    <Text style={styles.eventTitle}>{item.title}</Text>
                    {item.location ? (
                      <Text style={styles.eventLocation}>{item.location}</Text>
                    ) : null}
                    <View style={styles.badgeRow}>
                      {item.kind === "device" ? (
                        <>
                          <View
                            style={[
                              styles.badgeDot,
                              { backgroundColor: item.color ?? colors.primary },
                            ]}
                          />
                          <Text style={styles.badgeLabel}>
                            {appCopy.calendar.deviceBadge}
                          </Text>
                        </>
                      ) : (
                        <Text style={[styles.badgeLabel, styles.timaeBadge]}>
                          {appCopy.calendar.timaeBadge}
                        </Text>
                      )}
                    </View>
                  </View>

                  {item.kind === "timae" ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        appCopy.calendar.deleteAccessibilityLabel
                      }
                      hitSlop={spacing[2]}
                      onPress={() => deleteEvent.mutate(item.key)}
                      style={({ pressed }) => [
                        styles.deleteButton,
                        pressed && styles.deleteButtonPressed,
                      ]}
                    >
                      <Text style={styles.deleteGlyph}>×</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}

        {deleteEvent.isError ? (
          <Text style={styles.error}>{appCopy.calendar.deleteError}</Text>
        ) : null}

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
                onChangeText={setDateDraft}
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
      </ScrollView>

      <CalendarPicker
        visible={pickerOpen}
        calendars={calendars}
        onToggle={(id, selected) =>
          toggleCalendar.mutate({ id, selected })
        }
        onClose={() => setPickerOpen(false)}
        labels={{
          title: appCopy.calendar.calendarsTitle,
          hint: appCopy.calendar.calendarsHint,
          done: appCopy.calendar.doneAction,
          empty: appCopy.calendar.noDeviceCalendars,
        }}
      />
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
  deviceBlock: {
    gap: spacing[2],
  },
  deviceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  deviceSummary: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  deviceCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing[5],
    gap: spacing[3],
  },
  deviceTitle: {
    ...typography.title,
    color: colors.textPrimary,
  },
  deviceBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  deviceActions: {
    flexDirection: "row",
    gap: spacing[3],
  },
  flexButton: {
    flex: 1,
  },
  deviceHint: {
    ...typography.bodySmall,
    color: colors.textTertiary,
  },
  agendaHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  agendaDay: {
    ...typography.bodySmallMedium,
    color: colors.textSecondary,
  },
  agendaList: {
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
  allDayLabel: {
    ...typography.captionMedium,
    color: colors.primary,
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
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[1],
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
  },
  badgeLabel: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  timaeBadge: {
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
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
});
