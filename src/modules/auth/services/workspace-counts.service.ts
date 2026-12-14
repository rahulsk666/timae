import type { SQLiteDatabase } from "expo-sqlite";

import { supabase } from "@/lib/supabase";

export type WorkspaceCounts = {
  todos: number;
  journal: number;
  events: number;
  total: number;
};

function total(counts: Omit<WorkspaceCounts, "total">): WorkspaceCounts {
  return {
    ...counts,
    total: counts.todos + counts.journal + counts.events,
  };
}

/**
 * Count the rows visible to one workspace. `null` means guest data; an
 * account id means rows already claimed by that account.
 */
export async function countLocalWorkspace(
  db: SQLiteDatabase,
  cloudUserId: string | null,
): Promise<WorkspaceCounts> {
  const [todos, journal, events] = await Promise.all([
    db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM todos
       WHERE cloud_user_id IS ? AND deleted_at IS NULL`,
      cloudUserId,
    ),
    db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM journal_entries
       WHERE cloud_user_id IS ? AND deleted_at IS NULL`,
      cloudUserId,
    ),
    db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM events
       WHERE cloud_user_id IS ? AND deleted_at IS NULL`,
      cloudUserId,
    ),
  ]);

  return total({
    todos: todos?.count ?? 0,
    journal: journal?.count ?? 0,
    events: events?.count ?? 0,
  });
}

/**
 * Count what the account already holds in the cloud. Uses `head: true`
 * so only the count header travels, not the rows themselves.
 */
export async function countCloudWorkspace(
  userId: string,
): Promise<WorkspaceCounts> {
  const [todos, journal, events] = await Promise.all([
    supabase
      .from("todos")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase
      .from("journal_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("deleted_at", null),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("deleted_at", null),
  ]);

  const error = todos.error ?? journal.error ?? events.error;

  if (error) {
    throw new Error(error.message);
  }

  return total({
    todos: todos.count ?? 0,
    journal: journal.count ?? 0,
    events: events.count ?? 0,
  });
}
