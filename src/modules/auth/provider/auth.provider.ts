import type { Session } from "@supabase/supabase-js";
import { useEffect } from "react";
import { AppState } from "react-native";

import { getDatabase } from "@/db";
import { readDataMode, syncAtStartup, useSyncStore } from "@/sync";

import { AUTH_CONSTANTS } from "../constants/auth.constants";
import { authRepository } from "../repository/auth.repository";
import { disableGuestMode } from "../services/guest-mode.service";
import { useAuthStore } from "../store/auth.store";

/**
 * Bootstraps auth state for the whole app:
 * - restores any persisted session on launch,
 * - in Cloud mode, pulls the account's cloud changes before the app
 *   opens, with a hard time cap so an offline launch still opens on
 *   local data,
 * - keeps the Zustand store in sync with Supabase auth changes
 *   (sign-in, sign-up, sign-out, token refresh),
 * - pauses/resumes token auto-refresh with AppState (Supabase RN guidance),
 * - marks the store initialized so the root layout can gate routes
 *   without flashing the wrong group.
 *
 * There is no guest fallback: a launch without a session always lands on
 * the welcome screen.
 */
export function useAuthProvider() {
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const setSignedOut = useAuthStore((state) => state.setSignedOut);
  const setInitialized = useAuthStore((state) => state.setInitialized);

  useEffect(() => {
    let cancelled = false;

    /**
     * Monotonic token used to discard stale async work. A session event
     * that arrives while a previous decision is still awaiting the
     * startup pull must win: only the newest call may write the store.
     */
    let epoch = 0;

    // The first signed-in launch holds the splash until the pull ends.
    // Later token refreshes reuse the same promise instead of starting
    // another round trip.
    let startupFor: string | null = null;
    let startupPull: Promise<void> | null = null;

    const applySignedOut = async () => {
      const mine = ++epoch;

      if (cancelled || mine !== epoch) {
        return;
      }

      setSignedOut();
      setInitialized(true);
      useSyncStore.getState().reset();
    };

    const applySession = async (session: Session | null) => {
      if (!session?.user) {
        await applySignedOut();
        return;
      }

      const mine = ++epoch;
      const userId = session.user.id;
      // A cold launch waits for the cloud pull before the app opens.
      // An in-app upgrade already has the person inside the app, so the
      // merge prompt owns that decision and the sign-in action syncs.
      const needsStartupPull = !useAuthStore.getState().enteredApp;

      if (startupFor !== userId) {
        startupFor = userId;
        startupPull = (async () => {
          try {
            await disableGuestMode();
          } catch {
            // Best-effort cleanup; the account session stays valid.
          }

          if (!needsStartupPull) {
            return;
          }

          try {
            const db = await getDatabase();
            const mode = await readDataMode(db, userId);

            // Device-only accounts open immediately with no network calls.
            if (mode === "device") {
              return;
            }
          } catch {
            // If the setting cannot be read, fall back to Cloud mode.
          }

          await syncAtStartup(userId);
        })();
      }

      await startupPull;

      if (cancelled || mine !== epoch) {
        return;
      }

      setAuthenticated(userId, session.user.email ?? null);
      setInitialized(true);
    };

    // Never hang on the splash screen if session restore stalls.
    const timeout = setTimeout(() => {
      if (!cancelled && !useAuthStore.getState().initialized) {
        void applySignedOut();
      }
    }, AUTH_CONSTANTS.SESSION_INITIALIZATION_TIMEOUT);

    authRepository
      .getCurrentSession()
      .then((session) => {
        if (!cancelled) {
          void applySession(session);
        }
      })
      .catch(() => {
        if (!cancelled) {
          void applySignedOut();
        }
      });

    const unsubscribe = authRepository.subscribeToAuthStateChanges(
      (session) => {
        if (!cancelled) {
          void applySession(session);
        }
      },
    );

    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        authRepository.setAutoRefreshEnabled(state === "active");
      },
    );

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      unsubscribe();
      appStateSubscription.remove();
    };
  }, [setAuthenticated, setSignedOut, setInitialized]);
}
