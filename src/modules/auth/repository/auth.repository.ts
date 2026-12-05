import * as authApi from "../api/auth.api";

export const authRepository = {
  getCurrentSession: authApi.getCurrentSession,

  signIn: authApi.signIn,

  signUp: authApi.signUp,

  signOut: authApi.signOut,
};
