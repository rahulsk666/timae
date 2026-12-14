import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

import { colors, radius, spacing, typography } from "@/theme";

export type ToggleCalendar = {
  id: string;
  title: string;
  subtitle: string | null;
  color: string | null;
  selected: boolean;
};

type CalendarPickerProps = {
  visible: boolean;
  calendars: ToggleCalendar[];
  onToggle: (id: string, selected: boolean) => void;
  onClose: () => void;
  labels: {
    title: string;
    hint: string;
    done: string;
    empty: string;
  };
};

/** Sheet for choosing which device calendars Timae reads from. */
export function CalendarPicker({
  visible,
  calendars,
  onToggle,
  onClose,
  labels,
}: CalendarPickerProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{labels.title}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              hitSlop={spacing[2]}
            >
              <Text style={styles.done}>{labels.done}</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>{labels.hint}</Text>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
          >
            {calendars.length === 0 ? (
              <Text style={styles.empty}>{labels.empty}</Text>
            ) : (
              calendars.map((calendar) => (
                <View key={calendar.id} style={styles.row}>
                  <View
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: calendar.color ?? colors.primary,
                      },
                    ]}
                  />
                  <View style={styles.body}>
                    <Text style={styles.name} numberOfLines={1}>
                      {calendar.title}
                    </Text>
                    {calendar.subtitle ? (
                      <Text style={styles.source} numberOfLines={1}>
                        {calendar.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  <Switch
                    value={calendar.selected}
                    onValueChange={(value) => onToggle(calendar.id, value)}
                    trackColor={{
                      false: colors.border,
                      true: colors.primary,
                    }}
                  />
                </View>
              ))
            )}
          </ScrollView>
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
    maxHeight: "75%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[5],
    paddingBottom: spacing[8],
    gap: spacing[3],
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  done: {
    ...typography.bodyMedium,
    color: colors.primary,
  },
  hint: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    gap: spacing[1],
    paddingVertical: spacing[2],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  source: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  empty: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    paddingVertical: spacing[5],
    textAlign: "center",
  },
});
