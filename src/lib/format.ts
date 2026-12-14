const UNITS = ["B", "KB", "MB", "GB"] as const;

/** Compact, human-readable byte size for the storage row in Settings. */
export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }

  let value = bytes;
  let unit = 0;

  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }

  const rounded = value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1);

  return `${rounded} ${UNITS[unit]}`;
}
