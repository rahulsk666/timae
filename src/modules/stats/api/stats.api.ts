import { supabase } from "@/lib/supabase/client";

export type Stats = {
  journalEntries: number;
  todosCompleted: number;
  activeDays: number;
  currentStreak: number;
};

/**
 * One RPC round trip. Days are grouped in the device's local time by
 * passing the offset, so a late-night entry counts for the right day.
 */
export async function fetchStats(): Promise<Stats> {
  const { data, error } = await supabase.rpc("get_my_stats", {
    // Minutes east of UTC (getTimezoneOffset is minutes behind UTC).
    p_utc_offset_minutes: -new Date().getTimezoneOffset(),
  });

  if (error) {
    throw error;
  }

  const row = data?.[0];

  return {
    journalEntries: row?.journal_entries ?? 0,
    todosCompleted: row?.todos_completed ?? 0,
    activeDays: row?.active_days ?? 0,
    currentStreak: row?.current_streak ?? 0,
  };
}
