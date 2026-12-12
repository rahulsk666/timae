import type { Session } from "@supabase/supabase-js";
import { useEffect } from "react";
import { AppState } from "react-native";

import { AUTH_CONSTANTS } from "../constants/auth.constants";
import { authRepository } from "../repository/auth.repository";
import { useAuthStore } from "../store/auth.store";

/**
 * Bootstraps auth state for the whole app:
 * - restores any persisted session on launch,
 * - keeps the Zustand store in sync with Supabase auth changes
 *   (sign-in, sign-up, sign-out, token refresh),
 * - pauses/resumes token auto-refresh with AppState (Supabase RN guidance),
 * - marks the store initialized so the root layout can gate routes
 *   without flashing the wrong group.
 */
export function useAuthProvider() {
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const setGuest = useAuthStore((state) => state.setGuest);
  const setInitialized = useAuthStore((state) => state.setInitialized);

  useEffect(() => {
    let cancelled = false;

    const applySession = (session: Session | null) => {
      if (session?.user) {
        setAuthenticated(session.user.id, session.user.email ?? null);
      } else {
        setGuest();
      }

      setInitialized(true);
    };

    // Never hang on the splash screen if session restore stalls.
    const timeout = setTimeout(() => {
      if (!cancelled && !useAuthStore.getState().initialized) {
        setGuest();
        setInitialized(true);
      }
    }, AUTH_CONSTANTS.SESSION_INITIALIZATION_TIMEOUT);

    authRepository
      .getCurrentSession()
      .then((session) => {
        if (!cancelled) {
          applySession(session);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGuest();
          setInitialized(true);
        }
      });

    const unsubscribe = authRepository.subscribeToAuthStateChanges(
      (session) => {
        if (!cancelled) {
          applySession(session);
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
  }, [setAuthenticated, setGuest, setInitialized]);
}
