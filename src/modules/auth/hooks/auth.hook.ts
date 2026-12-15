import { useCallback, useState } from "react";

import { getDatabase } from "@/db";
import { appCopy } from "@/lib/appcopy";
import { clearPushToken } from "@/modules/notifications/services/push-token.service";
import { adoptGuestWorkspace, readDataMode, syncNow } from "@/sync";

import type { OAuthProvider } from "../api/auth.api";
import { authRepository } from "../repository/auth.repository";
import type { SignInInput, SignUpInput } from "../schema/auth.schema";
import { disableGuestMode } from "../services/guest-mode.service";
import {
  countCloudWorkspace,
  countLocalWorkspace,
} from "../services/workspace-counts.service";
import { requestMergeDecision } from "../store/merge.store";
import { useAuthStore } from "../store/auth.store";

/** Turn raw Supabase auth errors into messages worth showing a user. */
function mapAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();

  // Note: the `includes(...)` strings below are Supabase API error
  // messages matched verbatim — they are not display copy.
  if (message.includes("Invalid login credentials")) {
    return appCopy.authErrors.invalidCredentials;
  }

  if (
    message.includes("User already registered") ||
    message.includes("already been registered")
  ) {
    return appCopy.authErrors.accountAlreadyExists;
  }

  if (message.includes("Email not confirmed")) {
    return appCopy.authErrors.emailNotConfirmed;
  }

  if (message.includes("Password should be")) {
    return message;
  }

  if (
    normalized.includes("provider is not enabled") ||
    normalized.includes("unsupported provider") ||
    normalized.includes("provider not found")
  ) {
    return appCopy.authErrors.providerUnavailable;
  }

  if (message.includes("Network request failed") || message.includes("fetch")) {
    return appCopy.authErrors.serverUnreachable;
  }

  return message || appCopy.authErrors.fallback;
}

/**
 * Mark the store authenticated immediately after a successful auth call.
 *
 * The Supabase auth listener will do the same a moment later; doing it
 * here too means the router guard can open the app without waiting for
 * the event. The retired guest flag is cleared so an expired session
 * cannot reopen an old guest workspace.
 *
 * Cloud accounts: if this device still holds legacy guest rows, the
 * person is asked what should happen to them before any upload starts.
 * Merging is the default; the other choices keep the two workspaces
 * apart or cancel the sign-in entirely.
 *
 * Device-only accounts skip the cloud comparison and never upload.
 */
async function enterAccount(userId: string, email: string | null) {
  try {
    await disableGuestMode();
  } catch {
    // Best-effort cleanup; the account session stays valid regardless.
  }

  useAuthStore.getState().setAuthenticated(userId, email);

  let db;

  try {
    db = await getDatabase();
  } catch {
    // The account is usable without local storage; the database screen
    // already reports this failure.
    return;
  }

  const mode = await readDataMode(db, userId).catch(() => "cloud" as const);

  // Device-only accounts keep everything local. Legacy guest rows stay
  // hidden until Settings merges them; nothing is compared or uploaded.
  if (mode === "device") {
    return;
  }

  const local = await countLocalWorkspace(db, null).catch(() => null);

  if (!local) {
    void syncNow(userId).catch(() => {
      // The sync status in Settings surfaces the failure.
    });
    return;
  }

  if (local.total === 0) {
    void syncNow(userId).catch(() => {
      // The sync status in Settings surfaces the failure.
    });
    return;
  }

  let cloud: Awaited<ReturnType<typeof countCloudWorkspace>> | null = null;

  try {
    cloud = await countCloudWorkspace(userId);
  } catch {
    // Offline: still let the person merge locally and upload later.
    cloud = null;
  }

  const choice = await requestMergeDecision({ userId, email, local, cloud });

  if (choice === "cancel") {
    useAuthStore.getState().setSignedOut();

    try {
      await authRepository.signOut();
    } catch {
      // The local store is already signed out; a stale server session
      // expires on its own.
    }

    return;
  }

  if (choice === "merge") {
    try {
      await adoptGuestWorkspace(db, userId);
    } catch {
      // Adoption is idempotent; the next sync or launch retries it.
    }
  }

  void syncNow(userId).catch(() => {
    // The sync status in Settings surfaces the failure.
  });
}

/**
 * Generic runner for auth actions: tracks pending/error state and
 * re-throws so callers can still branch on the result (e.g. checking
 * whether sign-up returned a session).
 */
function useAuthAction<Data, Input>(
  run: (input: Input) => Promise<Data>,
): {
  isPending: boolean;
  error: string | null;
  clearError: () => void;
  execute: (input: Input) => Promise<Data>;
} {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const execute = useCallback(
    async (input: Input) => {
      setIsPending(true);
      setError(null);

      try {
        return await run(input);
      } catch (err) {
        setError(mapAuthError(err));
        throw err;
      } finally {
        setIsPending(false);
      }
    },
    [run],
  );

  return { isPending, error, clearError, execute };
}

export function useSignIn() {
  const run = useCallback(async (input: SignInInput) => {
    const data = await authRepository.signIn(input.email, input.password);

    if (data.user) {
      await enterAccount(data.user.id, data.user.email ?? null);
    }

    return data;
  }, []);
  const { execute, ...state } = useAuthAction(run);

  return { signIn: execute, ...state };
}

export function useSignUp() {
  const run = useCallback(async (input: SignUpInput) => {
    const data = await authRepository.signUp(input.email, input.password);

    // A session means confirmation is off and the account is ready.
    // Without one the person still needs to confirm their email.
    if (data.session?.user) {
      await enterAccount(
        data.session.user.id,
        data.session.user.email ?? null,
      );
    }

    return data;
  }, []);
  const { execute, ...state } = useAuthAction(run);

  return { signUp: execute, ...state };
}

export function useProviderSignIn() {
  const run = useCallback(async (provider: OAuthProvider) => {
    const result = await authRepository.signInWithProvider(provider);

    if (result?.session.user) {
      await enterAccount(
        result.session.user.id,
        result.session.user.email ?? null,
      );
    }

    return result;
  }, []);
  const { execute, ...state } = useAuthAction(run);

  return { signInWithProvider: execute, ...state };
}

export function useSignOut() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const signOut = useCallback(async () => {
    setIsPending(true);
    setError(null);

    try {
      const userId = useAuthStore.getState().userId;

      if (userId) {
        // Stop push delivery for this install on the way out.
        await clearPushToken(userId).catch(() => {
          // The row is removed with the account if this fails.
        });
      }

      await authRepository.signOut();
      useAuthStore.getState().setSignedOut();
    } catch (err) {
      setError(mapAuthError(err));
      throw err;
    } finally {
      setIsPending(false);
    }
  }, []);

  return { signOut, isPending, error, clearError };
}

/** Current auth state (status / user) for screens and components. */
export function useAuthState() {
  const status = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.userId);
  const email = useAuthStore((state) => state.email);
  const initialized = useAuthStore((state) => state.initialized);
  const enteredApp = useAuthStore((state) => state.enteredApp);

  return { status, userId, email, initialized, enteredApp };
}
