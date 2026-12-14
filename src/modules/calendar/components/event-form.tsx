import { addMinutes, format, parseISO } from "date-fns";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { appCopy } from "@/lib/appcopy";
import {
  combineDayAndTime,
  isDayKey,
  isTimeKey,
  toDayKey,
} from "@/lib/date";
import { colors, font, radius, spacing, typography } from "@/theme";

import type { CalendarEvent } from "../schema/event.types";

export type EventFormValues = {
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  description: string | null;
  reminderMinutes: number | null;
};

type EventFormProps = {
  mode: "create" | "edit";
  event: CalendarEvent | null;
  initialDay: string;
  submitting: boolean;
  error: string | null;
  deviceAvailable: boolean;
  deviceLinked: boolean;
  deviceBusy: boolean;
  deviceError: string | null;
  onToggleDevice: () => void;
  googleAvailable: boolean;
  googleLinked: boolean;
  googleBusy: boolean;
  googleError: string | null;
  googleConflict: boolean;
  onPushGoogle: () => void;
  onRemoveGoogle: () => void;
  onOverwriteGoogle: () => void;
  onSubmit: (values: EventFormValues) => void;
  onDelete: () => void;
  onClose: () => void;
};

const DURATIONS = [30, 60, 90, 120];
const REMINDERS: { label: string; value: number | null }[] = [
  { label: "None", value: null },
  { label: "5 min", value: 5 },
  { label: "10 min", value: 10 },
  { label: "15 min", value: 15 },
  { label: "30 min", value: 30 },
  { label: "1 hour", value: 60 },
];

function nextHourTime() {
  const next = new Date();
  next.setHours(next.getHours() + 1, 0, 0, 0);

  return format(next, "HH:mm");
}

function durationLabel(minutes: number) {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = minutes / 60;

  return hours === 1 ? "1 hour" : `${hours} hours`;
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && styles.chipPressed,
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EventForm({
  mode,
  event,
  initialDay,
  submitting,
  error,
  deviceAvailable,
  deviceLinked,
  deviceBusy,
  deviceError,
  onToggleDevice,
  googleAvailable,
  googleLinked,
  googleBusy,
  googleError,
  googleConflict,
  onPushGoogle,
  onRemoveGoogle,
  onOverwriteGoogle,
  onSubmit,
  onDelete,
  onClose,
}: EventFormProps) {
  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(
    event ? toDayKey(parseISO(event.startsAt)) : initialDay,
  );
  const [time, setTime] = useState(
    event ? format(parseISO(event.startsAt), "HH:mm") : nextHourTime(),
  );
  const [duration, setDuration] = useState(() => {
    if (!event) {
      return 60;
    }

    const minutes = Math.round(
      (parseISO(event.endsAt).getTime() -
        parseISO(event.startsAt).getTime()) /
        60_000,
    );

    return DURATIONS.includes(minutes) ? minutes : 60;
  });
  const [location, setLocation] = useState(event?.location ?? "");
  const [notes, setNotes] = useState(event?.description ?? "");
  const [reminder, setReminder] = useState<number | null>(
    event?.reminderMinutes ?? null,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = () => {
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

    setFormError(null);
    onSubmit({
      title: title.trim(),
      startsAt: startsAt.toISOString(),
      endsAt: addMinutes(startsAt, duration).toISOString(),
      location: location.trim() || null,
      description: notes.trim() || null,
      reminderMinutes: reminder,
    });
  };

  return (
    <Modal
      visible
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.heading}>
              {mode === "edit"
                ? appCopy.calendar.editEventTitle
                : appCopy.calendar.composerTitle}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              hitSlop={spacing[2]}
            >
              <Text style={styles.cancel}>{appCopy.calendar.cancelAction}</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.form}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
          >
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

            <View style={styles.fieldGroup}>
              <Text style={styles.groupLabel}>
                {appCopy.calendar.durationLabel}
              </Text>
              <View style={styles.chips}>
                {DURATIONS.map((minutes) => (
                  <Chip
                    key={minutes}
                    label={durationLabel(minutes)}
                    selected={duration === minutes}
                    onPress={() => setDuration(minutes)}
                  />
                ))}
              </View>
            </View>

            <TextField
              label={appCopy.calendar.locationLabel}
              value={location}
              onChangeText={setLocation}
              placeholder={appCopy.calendar.locationPlaceholder}
              maxLength={300}
            />

            <TextField
              label={appCopy.calendar.notesLabel}
              value={notes}
              onChangeText={setNotes}
              placeholder={appCopy.calendar.notesPlaceholder}
              maxLength={4000}
              multiline
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.groupLabel}>
                {appCopy.calendar.reminderLabel}
              </Text>
              <View style={styles.chips}>
                {REMINDERS.map((option) => (
                  <Chip
                    key={option.label}
                    label={option.label}
                    selected={reminder === option.value}
                    onPress={() => setReminder(option.value)}
                  />
                ))}
              </View>
            </View>

            {mode === "edit" ? (
              <View style={styles.deviceCard}>
                <Text style={styles.deviceTitle}>
                  {appCopy.calendar.deviceExportTitle}
                </Text>
                <Text style={styles.deviceBody}>
                  {deviceLinked
                    ? appCopy.calendar.deviceExportLinked
                    : appCopy.calendar.deviceExportHint}
                </Text>
                {deviceAvailable ? (
                  <Button
                    title={
                      deviceLinked
                        ? appCopy.calendar.deviceRemoveAction
                        : appCopy.calendar.deviceExportAction
                    }
                    variant="secondary"
                    loading={deviceBusy}
                    onPress={onToggleDevice}
                  />
                ) : (
                  <Text style={styles.hint}>
                    {appCopy.calendar.deviceExportUnavailable}
                  </Text>
                )}
                {deviceError ? (
                  <Text style={styles.error}>{deviceError}</Text>
                ) : null}
              </View>
            ) : null}

            {mode === "edit" ? (
              <View style={styles.deviceCard}>
                <Text style={styles.deviceTitle}>
                  {appCopy.calendar.googleExportTitle}
                </Text>
                <Text style={styles.deviceBody}>
                  {googleLinked
                    ? appCopy.calendar.googleExportLinked
                    : appCopy.calendar.googleExportHint}
                </Text>
                {googleAvailable ? (
                  <>
                    <Button
                      title={
                        googleLinked
                          ? appCopy.calendar.googleUpdateAction
                          : appCopy.calendar.googleExportAction
                      }
                      variant="secondary"
                      loading={googleBusy}
                      onPress={onPushGoogle}
                    />
                    {googleLinked ? (
                      <Button
                        title={appCopy.calendar.googleRemoveAction}
                        variant="secondary"
                        onPress={onRemoveGoogle}
                      />
                    ) : null}
                  </>
                ) : (
                  <Text style={styles.hint}>
                    {appCopy.calendar.googleExportUnavailable}
                  </Text>
                )}
                {googleError ? (
                  <Text style={styles.error}>{googleError}</Text>
                ) : null}
                {googleConflict ? (
                  <Button
                    title={appCopy.calendar.googleOverwriteAction}
                    variant="danger"
                    loading={googleBusy}
                    onPress={onOverwriteGoogle}
                  />
                ) : null}
              </View>
            ) : null}

            {formError ? (
              <Text style={styles.error}>{formError}</Text>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </ScrollView>

          <View style={styles.actions}>
            <Button
              title={
                mode === "edit"
                  ? appCopy.calendar.saveAction
                  : appCopy.calendar.addAction
              }
              loading={submitting}
              onPress={handleSubmit}
            />
            {mode === "edit" ? (
              <Button
                title={appCopy.calendar.deleteAction}
                variant="danger"
                onPress={onDelete}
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
    justifyContent: "flex-end",
    backgroundColor: colors.overlayStrong,
  },
  backdropFill: {
    flex: 1,
  },
  sheet: {
    maxHeight: "90%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: spacing[5],
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  heading: {
    ...typography.title,
    color: colors.textPrimary,
  },
  cancel: {
    ...typography.bodyMedium,
    color: colors.primary,
  },
  form: {
    flexGrow: 0,
  },
  formContent: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[4],
    gap: spacing[4],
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
  fieldGroup: {
    gap: spacing[2],
  },
  groupLabel: {
    ...typography.label,
    color: colors.textPrimary,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
  },
  chip: {
    paddingHorizontal: spacing[4],
    height: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipPressed: {
    opacity: 0.7,
  },
  chipLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  chipLabelSelected: {
    color: colors.textInverse,
    fontFamily: font("inter", "medium"),
  },
  deviceCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing[4],
    gap: spacing[2],
  },
  deviceTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  deviceBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  hint: {
    ...typography.bodySmall,
    color: colors.textTertiary,
  },
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
  actions: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    paddingBottom: spacing[8],
    gap: spacing[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
