import {
  addDays,
  endOfDay,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useMemo, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/button";
import { EmptyState } from "@/components/empty-state";
import { ScreenHeader } from "@/components/screen-header";
import { appCopy } from "@/lib/appcopy";
import { formatTime, toDayKey, todayKey } from "@/lib/date";
import { CalendarPicker } from "@/modules/calendar/components/calendar-picker";
import {
  EventForm,
  type EventFormValues,
} from "@/modules/calendar/components/event-form";
import { MonthGrid } from "@/modules/calendar/components/month-grid";
import {
  useCalendarPermission,
  useDeviceCalendars,
  useDeviceMonthEvents,
  useRequestCalendarPermission,
  useToggleDeviceCalendar,
} from "@/modules/calendar/hooks/device-calendar.hooks";
import {
  eventKeys,
  useCreateEvent,
  useDeleteEvent,
  useEventReminderReconciliation,
  useEventsInRange,
  useUpdateEvent,
} from "@/modules/calendar/hooks/event.hooks";
import {
  useGoogleConnection,
  useGoogleMonthEvents,
} from "@/modules/calendar/hooks/google-calendar.hooks";
import { eventRepository } from "@/modules/calendar/repository/event.repository";
import type { CalendarEvent } from "@/modules/calendar/schema/event.types";
import type { DeviceEvent } from "@/modules/calendar/services/device-calendar.service";
import {
  exportEventToDevice,
  removeExportedDeviceEvent,
} from "@/modules/calendar/services/event-export.service";
import {
  exportEventToGoogle,
  GoogleStaleWriteError,
  removeGoogleMirror,
} from "@/modules/calendar/services/google-event-export.service";
import type { GoogleEvent } from "@/modules/calendar/services/google-event-sync.service";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import { colors, radius, spacing, typography } from "@/theme";

type AgendaItem = {
  key: string;
  kind: "timae" | "device" | "google";
  title: string;
  location: string | null;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  color: string | null;
  reminderMinutes: number | null;
};

type FormState = { mode: "create" } | { mode: "edit"; id: string };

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
    reminderMinutes: event.reminderMinutes,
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
    reminderMinutes: null,
  };
}

function toGoogleAgendaItem(event: GoogleEvent): AgendaItem {
  return {
    key: event.id,
    kind: "google",
    title: event.title || "(No title)",
    location: event.location,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    allDay: event.allDay,
    color: event.calendarColor,
    reminderMinutes: null,
  };
}

export default function CalendarScreen() {
  const queryClient = useQueryClient();
  const { userId } = useAuthState();

  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(new Date()),
  );
  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [introDismissed, setIntroDismissed] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleConflict, setGoogleConflict] = useState(false);

  useEventReminderReconciliation();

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

  const googleConnection = useGoogleConnection();
  const googleMonth = useGoogleMonthEvents(
    rangeStartIso,
    rangeEndIso,
    googleConnection.data?.connected ?? false,
  );
  // Exported Timae events come back from Google as their own copy;
  // hide that copy so the day does not show the event twice.
  const googleEvents = useMemo(() => {
    const linkedIds = new Set(
      (timaeMonth.data ?? [])
        .map((event) => event.googleEventId)
        .filter((id): id is string => Boolean(id)),
    );

    return (googleMonth.data ?? []).filter(
      (event) => !linkedIds.has(event.id),
    );
  }, [googleMonth.data, timaeMonth.data]);

  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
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

    for (const event of googleEvents) {
      for (const key of dayKeysBetween(event.startsAt, event.endsAt)) {
        days.add(key);
      }
    }

    return days;
  }, [deviceEvents, googleEvents, timaeMonth.data]);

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
          toDeviceAgendaItem(
            event,
            calendarColors.get(event.calendarId) ?? null,
          ),
        );
      }
    }

    for (const event of googleEvents) {
      if (overlaps(event.startsAt, event.endsAt)) {
        items.push(toGoogleAgendaItem(event));
      }
    }

    return items.sort(
      (a, b) =>
        Number(b.allDay) - Number(a.allDay) ||
        a.startsAt.localeCompare(b.startsAt),
    );
  }, [
    calendarColors,
    dayEndIso,
    dayStartIso,
    deviceEvents,
    googleEvents,
    timaeMonth.data,
  ]);

  const editingEvent =
    form?.mode === "edit"
      ? (timaeMonth.data ?? []).find((event) => event.id === form.id) ?? null
      : null;

  const handleChangeMonth = (month: Date) => {
    const next = startOfMonth(month);
    const today = new Date();

    setVisibleMonth(next);
    setSelectedDay(
      next.getFullYear() === today.getFullYear() &&
        next.getMonth() === today.getMonth()
        ? todayKey()
        : toDayKey(next),
    );
  };

  const handleToday = () => {
    setVisibleMonth(startOfMonth(new Date()));
    setSelectedDay(todayKey());
  };

  const openCreate = () => {
    setDeviceError(null);
    setGoogleError(null);
    setGoogleConflict(false);
    setForm({ mode: "create" });
  };

  const openEdit = (id: string) => {
    setDeviceError(null);
    setGoogleError(null);
    setGoogleConflict(false);
    setForm({ mode: "edit", id });
  };

  const closeForm = () => {
    setForm(null);
    setDeviceError(null);
    setGoogleError(null);
    setGoogleConflict(false);
  };

  const syncDeviceMirror = async (event: CalendarEvent) => {
    if (!event.deviceEventId) {
      return;
    }

    try {
      const link = await exportEventToDevice(event);
      await eventRepository.setDeviceLink(event.id, link);
      await queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
    } catch {
      // The mirror is optional; the Timae event is already saved.
    }
  };

  const handleSubmit = (values: EventFormValues) => {
    if (form?.mode === "edit" && editingEvent) {
      updateEvent.mutate(
        { id: editingEvent.id, input: values },
        {
          onSuccess: async (saved) => {
            closeForm();

            if (saved) {
              await syncDeviceMirror(saved);
            }
          },
        },
      );
      return;
    }

    createEvent.mutate(values, { onSuccess: () => closeForm() });
  };

  const handleDelete = () => {
    if (!editingEvent) {
      return;
    }

    if (editingEvent.deviceEventId) {
      void removeExportedDeviceEvent(editingEvent.deviceEventId);
    }

    if (editingEvent.googleEventId) {
      void removeGoogleMirror(editingEvent);
    }

    deleteEvent.mutate(editingEvent.id, { onSuccess: () => closeForm() });
  };

  const handleToggleDevice = async () => {
    if (!editingEvent) {
      return;
    }

    setDeviceBusy(true);
    setDeviceError(null);

    try {
      if (editingEvent.deviceEventId) {
        await removeExportedDeviceEvent(editingEvent.deviceEventId);
        await eventRepository.setDeviceLink(editingEvent.id, {
          deviceEventId: null,
          deviceCalendarId: null,
        });
      } else {
        const link = await exportEventToDevice(editingEvent);
        await eventRepository.setDeviceLink(editingEvent.id, link);
      }

      await queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
    } catch {
      setDeviceError(appCopy.calendar.deviceExportError);
    } finally {
      setDeviceBusy(false);
    }
  };

  const handlePushGoogle = async (force = false) => {
    if (!editingEvent) {
      return;
    }

    setGoogleBusy(true);
    setGoogleError(null);
    setGoogleConflict(false);

    try {
      const link = await exportEventToGoogle(editingEvent, { force });
      await eventRepository.setGoogleLink(editingEvent.id, link);
      await queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
    } catch (error) {
      if (error instanceof GoogleStaleWriteError) {
        setGoogleConflict(true);
        setGoogleError(appCopy.calendar.googleConflict);
      } else {
        setGoogleError(appCopy.calendar.googleExportError);
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleRemoveGoogle = async () => {
    if (!editingEvent) {
      return;
    }

    setGoogleBusy(true);
    setGoogleError(null);
    setGoogleConflict(false);

    try {
      await removeGoogleMirror(editingEvent);
      await eventRepository.setGoogleLink(editingEvent.id, {
        googleEventId: null,
        googleCalendarId: null,
        googleEtag: null,
        googleUpdatedAt: null,
      });
      await queryClient.invalidateQueries({
        queryKey: eventKeys.workspace(userId),
      });
    } catch {
      setGoogleError(appCopy.calendar.googleExportError);
    } finally {
      setGoogleBusy(false);
    }
  };

  const formError =
    form?.mode === "edit"
      ? updateEvent.isError
        ? appCopy.calendar.updateError
        : deleteEvent.isError
          ? appCopy.calendar.deleteError
          : null
      : createEvent.isError
        ? appCopy.calendar.addError
        : null;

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
          onSelectDay={setSelectedDay}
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

              const body = (
                <>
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
                      {item.kind === "timae" ? (
                        <>
                          <Text style={[styles.badgeLabel, styles.timaeBadge]}>
                            {appCopy.calendar.timaeBadge}
                          </Text>
                          {item.reminderMinutes != null ? (
                            <Text style={styles.badgeLabel}>
                              ·{" "}
                              {appCopy.calendar.reminderBadge(
                                item.reminderMinutes,
                              )}
                            </Text>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <View
                            style={[
                              styles.badgeDot,
                              {
                                backgroundColor:
                                  item.color ?? colors.primary,
                              },
                            ]}
                          />
                          <Text style={styles.badgeLabel}>
                            {item.kind === "device"
                              ? appCopy.calendar.deviceBadge
                              : appCopy.calendar.googleBadge}
                          </Text>
                        </>
                      )}
                    </View>
                  </View>
                </>
              );

              return item.kind === "timae" ? (
                <Pressable
                  key={`timae:${item.key}`}
                  accessibilityRole="button"
                  onPress={() => openEdit(item.key)}
                  style={({ pressed }) => [
                    styles.eventRow,
                    pressed && styles.eventRowPressed,
                  ]}
                >
                  {body}
                </Pressable>
              ) : (
                <View key={`device:${item.key}`} style={styles.eventRow}>
                  {body}
                </View>
              );
            })}
          </View>
        )}

        <Button
          title={appCopy.calendar.newEventAction}
          onPress={openCreate}
        />
      </ScrollView>

      <CalendarPicker
        visible={pickerOpen}
        calendars={calendars.map((calendar) => ({
          id: calendar.id,
          title: calendar.title,
          subtitle: calendar.source,
          color: calendar.color,
          selected: calendar.selected,
        }))}
        onToggle={(id, selected) => toggleCalendar.mutate({ id, selected })}
        onClose={() => setPickerOpen(false)}
        labels={{
          title: appCopy.calendar.calendarsTitle,
          hint: appCopy.calendar.calendarsHint,
          done: appCopy.calendar.doneAction,
          empty: appCopy.calendar.noDeviceCalendars,
        }}
      />

      {form && (form.mode === "create" || editingEvent) ? (
        <EventForm
          key={form.mode === "edit" ? `edit:${form.id}` : "create"}
          mode={form.mode}
          event={editingEvent}
          initialDay={selectedDay}
          submitting={createEvent.isPending || updateEvent.isPending}
          error={formError}
          deviceAvailable={permissionState === "granted"}
          deviceLinked={Boolean(editingEvent?.deviceEventId)}
          deviceBusy={deviceBusy}
          deviceError={deviceError}
          onToggleDevice={handleToggleDevice}
          googleAvailable={googleConnection.data?.connected ?? false}
          googleLinked={Boolean(editingEvent?.googleEventId)}
          googleBusy={googleBusy}
          googleError={googleError}
          googleConflict={googleConflict}
          onPushGoogle={() => void handlePushGoogle()}
          onRemoveGoogle={() => void handleRemoveGoogle()}
          onOverwriteGoogle={() => void handlePushGoogle(true)}
          onSubmit={handleSubmit}
          onDelete={handleDelete}
          onClose={closeForm}
        />
      ) : null}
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
  eventRowPressed: {
    backgroundColor: colors.surfaceSubtle,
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
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
});
