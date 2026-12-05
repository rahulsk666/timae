export const AUTH_CONSTANTS = {
  MIN_PASSWORD_LENGTH: 6,

  SESSION_INITIALIZATION_TIMEOUT: 10_000,

  ROUTES: {
    SIGN_IN: "/sign-in",
    SIGN_UP: "/sign-up",
  },
} as const;
