import { create } from "zustand";

import type { AuthStatus } from "../schema/auth.types";

type AuthState = {
  status: AuthStatus;

  userId: string | null;

  email: string | null;

  initialized: boolean;

  /**
   * True once a real account is signed in. The root layout uses this to
   * show the welcome/sign-in screen before the app opens, and sign-out
   * flips it back to false. There is no guest state: every launch
   * without a session lands on the welcome screen.
   */
  enteredApp: boolean;

  setLoading: () => void;

  setSignedOut: () => void;

  setAuthenticated: (userId: string, email?: string | null) => void;

  setInitialized: (initialized: boolean) => void;

  leaveApp: () => void;

  reset: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: "loading",

  userId: null,

  email: null,

  initialized: false,

  enteredApp: false,

  setLoading: () =>
    set({
      status: "loading",
    }),

  setSignedOut: () =>
    set({
      status: "signedOut",
      userId: null,
      email: null,
      enteredApp: false,
    }),

  setAuthenticated: (userId, email = null) =>
    set({
      status: "authenticated",
      userId,
      email,
      enteredApp: true,
    }),

  setInitialized: (initialized) =>
    set({
      initialized,
    }),

  leaveApp: () =>
    set({
      enteredApp: false,
    }),

  reset: () =>
    set({
      status: "loading",
      userId: null,
      email: null,
      initialized: false,
      enteredApp: false,
    }),
}));
