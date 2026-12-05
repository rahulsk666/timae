import { create } from "zustand";

import type { AuthStatus } from "../schema/auth.types";

type AuthState = {
  status: AuthStatus;

  userId: string | null;

  email: string | null;

  initialized: boolean;

  setLoading: () => void;

  setGuest: () => void;

  setAuthenticated: (userId: string, email?: string | null) => void;

  setInitialized: (initialized: boolean) => void;

  reset: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: "loading",

  userId: null,

  email: null,

  initialized: false,

  setLoading: () =>
    set({
      status: "loading",
    }),

  setGuest: () =>
    set({
      status: "guest",
      userId: null,
      email: null,
    }),

  setAuthenticated: (userId, email = null) =>
    set({
      status: "authenticated",
      userId,
      email,
    }),

  setInitialized: (initialized) =>
    set({
      initialized,
    }),

  reset: () =>
    set({
      status: "loading",
      userId: null,
      email: null,
      initialized: false,
    }),
}));
