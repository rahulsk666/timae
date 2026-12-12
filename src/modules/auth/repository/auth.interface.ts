import type * as authApi from "../api/auth.api";

export interface AuthRepository {
  getCurrentSession: typeof authApi.getCurrentSession;
  signIn: typeof authApi.signIn;
  signUp: typeof authApi.signUp;
  signOut: typeof authApi.signOut;
  subscribeToAuthStateChanges: typeof authApi.subscribeToAuthStateChanges;
  setAutoRefreshEnabled: typeof authApi.setAutoRefreshEnabled;
}
