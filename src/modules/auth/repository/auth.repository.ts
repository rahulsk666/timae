import * as authApi from "../api/auth.api";

import type { AuthRepository } from "./auth.interface";

export const authRepository: AuthRepository = {
  getCurrentSession: authApi.getCurrentSession,
  signIn: authApi.signIn,
  signUp: authApi.signUp,
  signInWithProvider: authApi.signInWithProvider,
  linkProvider: authApi.linkProvider,
  listIdentities: authApi.listIdentities,
  signOut: authApi.signOut,
  subscribeToAuthStateChanges: authApi.subscribeToAuthStateChanges,
  setAutoRefreshEnabled: authApi.setAutoRefreshEnabled,
};
