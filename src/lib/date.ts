import {
  format,
  isToday,
  isYesterday,
  parseISO,
  startOfDay,
  endOfDay,
} from "date-fns";

/** Local calendar key used for todos and day grouping (`yyyy-MM-dd`). */
export function todayKey() {
  return format(new Date(), "yyyy-MM-dd");
}

export function toDayKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

/** UTC ISO bounds for a local calendar day, used against stored timestamps. */
export function dayBounds(dayKey: string) {
  const start = startOfDay(parseISO(dayKey));
  const end = endOfDay(parseISO(dayKey));

  return { start: start.toISOString(), end: end.toISOString() };
}

export function formatDayHeading(dayKey: string) {
  const date = parseISO(dayKey);

  if (isToday(date)) {
    return "Today";
  }

  if (isYesterday(date)) {
    return "Yesterday";
  }

  return format(date, "EEEE, MMMM d");
}

export function formatTime(iso: string) {
  return format(parseISO(iso), "h:mm a");
}

export function formatEventDay(iso: string) {
  return format(parseISO(iso), "EEE, MMM d");
}

export function formatDateLabel(dayKey: string) {
  return format(parseISO(dayKey), "EEE, MMM d");
}

export function formatLongDate(date = new Date()) {
  return format(date, "EEEE, MMMM d");
}

export function formatLastSynced(iso: string) {
  const date = parseISO(iso);

  if (isToday(date)) {
    return `Today at ${format(date, "h:mm a")}`;
  }

  return format(date, "MMM d, h:mm a");
}

export function isDayKey(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function isTimeKey(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Build a local Date from a `yyyy-MM-dd` + `HH:mm` pair. */
export function combineDayAndTime(dayKey: string, timeKey: string) {
  return new Date(`${dayKey}T${timeKey}:00`);
}
