/**
 * All user-facing text for the app, in one place.
 *
 * Screens, components, and the auth module should read their strings
 * from here instead of hard-coding copy inline, so wording changes
 * (and future localization) only touch this file.
 */
export const appCopy = {
  brand: {
    name: "Timae",
    tagline:
      "Know where your hours went. Remember how you spent your days.",
  },

  auth: {
    loginTab: "Login",
    registerTab: "Register",

    welcomeBackTitle: "Welcome back",
    createAccountTitle: "Create your account",
    loginSubtitle: "Log in to continue tracking your time.",
    registerSubtitle: "Start tracking where your hours go.",

    emailLabel: "Email",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    confirmPasswordLabel: "Confirm password",
    confirmPasswordPlaceholder: "Re-enter your password",

    loginSubmit: "Log in",
    registerSubmit: "Create account",

    newToTimaePrompt: "New to Timae? ",
    createAccountLink: "Create an account",
    alreadyHaveAccountPrompt: "Already have an account? ",
    loginLink: "Log in",

    checkEmailNotice:
      "Account created. Check your email to confirm your account, then log in.",
  },

  dashboard: {
    title: "Dashboard",
    subtitle: "Where did your time go today?",
    signedInAs: "Signed in as",
    noEmail: "No email on this account",
    emptyHint: "Your activity timeline will appear here.",
    signOut: "Sign out",
  },

  fields: {
    showPassword: "Show",
    hidePassword: "Hide",
    showPasswordAccessibilityLabel: "Show password",
    hidePasswordAccessibilityLabel: "Hide password",
  },

  validation: {
    emailRequired: "Email is required",
    emailInvalid: "Please enter a valid email",
    passwordTooShort: (minLength: number) =>
      `Password must be at least ${minLength} characters`,
    confirmPasswordRequired: "Please confirm your password",
    passwordsDoNotMatch: "Passwords do not match",
  },

  authErrors: {
    invalidCredentials: "Invalid email or password. Please try again.",
    accountAlreadyExists:
      "An account with this email already exists. Try logging in instead.",
    emailNotConfirmed: "Please confirm your email before logging in.",
    serverUnreachable:
      "Could not reach the server. Check your connection and try again.",
    fallback: "Something went wrong. Please try again.",
  },

  configErrors: {
    missingSupabaseUrl:
      "Missing EXPO_PUBLIC_SUPABASE_URL environment variable.",
    missingSupabaseKey:
      "Missing EXPO_PUBLIC_SUPABASE_KEY environment variable.",
  },
} as const;

export type AppCopy = typeof appCopy;
