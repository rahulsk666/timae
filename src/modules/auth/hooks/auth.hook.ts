import { useCallback, useState } from "react";

import { appCopy } from "@/lib/appcopy";

import { authRepository } from "../repository/auth.repository";
import type { SignInInput, SignUpInput } from "../schema/auth.schema";
import { useAuthStore } from "../store/auth.store";

/** Turn raw Supabase auth errors into messages worth showing a user. */
function mapAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";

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

  if (message.includes("Network request failed") || message.includes("fetch")) {
    return appCopy.authErrors.serverUnreachable;
  }

  return message || appCopy.authErrors.fallback;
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
  const run = useCallback(
    (input: SignInInput) =>
      authRepository.signIn(input.email, input.password),
    [],
  );
  const { execute, ...state } = useAuthAction(run);

  return { signIn: execute, ...state };
}

export function useSignUp() {
  const run = useCallback(
    (input: SignUpInput) =>
      authRepository.signUp(input.email, input.password),
    [],
  );
  const { execute, ...state } = useAuthAction(run);

  return { signUp: execute, ...state };
}

export function useSignOut() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const signOut = useCallback(async () => {
    setIsPending(true);
    setError(null);

    try {
      await authRepository.signOut();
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

  return { status, userId, email, initialized };
}
