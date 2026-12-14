import { create } from "zustand";

export type SyncPhase = "idle" | "syncing" | "synced" | "offline" | "error";

type SyncState = {
  phase: SyncPhase;
  /** ISO timestamp of the last fully successful sync this launch. */
  lastSyncedAt: string | null;
  /** Friendly message for the last failure, if any. */
  error: string | null;
  start: () => void;
  succeed: (at: string) => void;
  fail: (phase: Extract<SyncPhase, "offline" | "error">, message: string) => void;
  reset: () => void;
};

export const useSyncStore = create<SyncState>((set) => ({
  phase: "idle",
  lastSyncedAt: null,
  error: null,

  start: () =>
    set({
      phase: "syncing",
      error: null,
    }),

  succeed: (at) =>
    set({
      phase: "synced",
      lastSyncedAt: at,
      error: null,
    }),

  fail: (phase, message) =>
    set({
      phase,
      error: message,
    }),

  reset: () =>
    set({
      phase: "idle",
      lastSyncedAt: null,
      error: null,
    }),
}));
