import {
  addDays,
  addMonths,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { toDayKey } from "@/lib/date";
import { colors, radius, spacing, typography } from "@/theme";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const CELLS = 42;

type MonthGridProps = {
  month: Date;
  selectedDay: string;
  eventDays: Set<string>;
  onSelectDay: (dayKey: string) => void;
  onChangeMonth: (month: Date) => void;
  onToday: () => void;
  labels: { prev: string; next: string; today: string };
};

/**
 * A plain 6x7 month grid. Days with anything scheduled get a dot; the
 * selected day is filled and today keeps an outline.
 */
export function MonthGrid({
  month,
  selectedDay,
  eventDays,
  onSelectDay,
  onChangeMonth,
  onToday,
  labels,
}: MonthGridProps) {
  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const today = toDayKey(new Date());
  const days = Array.from({ length: CELLS }, (_, index) =>
    addDays(gridStart, index),
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.monthLabel}>{format(month, "MMMM yyyy")}</Text>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={labels.prev}
            hitSlop={spacing[2]}
            onPress={() => onChangeMonth(subMonths(month, 1))}
            style={({ pressed }) => [
              styles.arrow,
              pressed && styles.arrowPressed,
            ]}
          >
            <Text style={styles.arrowGlyph}>‹</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={labels.today}
            onPress={onToday}
            style={({ pressed }) => [
              styles.todayButton,
              pressed && styles.arrowPressed,
            ]}
          >
            <Text style={styles.todayLabel}>{labels.today}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={labels.next}
            hitSlop={spacing[2]}
            onPress={() => onChangeMonth(addMonths(month, 1))}
            style={({ pressed }) => [
              styles.arrow,
              pressed && styles.arrowPressed,
            ]}
          >
            <Text style={styles.arrowGlyph}>›</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.weekdays}>
        {WEEKDAYS.map((label, index) => (
          <Text key={`${label}-${index}`} style={styles.weekday}>
            {label}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map((day) => {
          const key = toDayKey(day);
          const inMonth = isSameMonth(day, month);
          const selected = key === selectedDay;
          const isToday = key === today;
          const hasEvents = eventDays.has(key);

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelectDay(key)}
              style={styles.cell}
            >
              <View
                style={[
                  styles.dayNumber,
                  isToday && !selected && styles.dayNumberToday,
                  selected && styles.dayNumberSelected,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    !inMonth && styles.dayTextOutside,
                    isToday && !selected && styles.dayTextToday,
                    selected && styles.dayTextSelected,
                  ]}
                >
                  {format(day, "d")}
                </Text>
              </View>
              <View style={styles.dotRow}>
                {hasEvents ? (
                  <View
                    style={[styles.dot, selected && styles.dotSelected]}
                  />
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[4],
    gap: spacing[3],
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing[2],
  },
  monthLabel: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[2],
  },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowPressed: {
    backgroundColor: colors.surfaceSubtle,
  },
  arrowGlyph: {
    ...typography.h2,
    color: colors.textSecondary,
    lineHeight: 30,
  },
  todayButton: {
    paddingHorizontal: spacing[3],
    height: 32,
    borderRadius: radius.full,
    justifyContent: "center",
  },
  todayLabel: {
    ...typography.captionMedium,
    color: colors.primary,
  },
  weekdays: {
    flexDirection: "row",
  },
  weekday: {
    width: `${100 / 7}%`,
    textAlign: "center",
    ...typography.caption,
    color: colors.textTertiary,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cell: {
    width: `${100 / 7}%`,
    alignItems: "center",
    paddingVertical: spacing[1],
    gap: 3,
  },
  dayNumber: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNumberToday: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  dayNumberSelected: {
    backgroundColor: colors.primary,
  },
  dayText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  dayTextOutside: {
    color: colors.textTertiary,
  },
  dayTextToday: {
    color: colors.primary,
  },
  dayTextSelected: {
    color: colors.textInverse,
  },
  dotRow: {
    height: 4,
    justifyContent: "center",
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  dotSelected: {
    backgroundColor: colors.textTertiary,
  },
});
