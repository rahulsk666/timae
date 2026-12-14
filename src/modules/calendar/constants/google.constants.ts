import { Platform } from "react-native";

/**
 * Google Calendar OAuth configuration.
 *
 * Client IDs are public identifiers (they ship inside the app), so they
 * come from `EXPO_PUBLIC_*` variables. No client secret is used: the
 * native iOS/Android clients are public clients and the flow relies on
 * PKCE.
 */

export const GOOGLE_DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
  userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
};

export const GOOGLE_CALENDAR_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events",
];

const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_IOS_CLIENT_ID ?? "";
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_ANDROID_CLIENT_ID ?? "";
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "";

export function googleClientId() {
  if (Platform.OS === "ios") {
    return IOS_CLIENT_ID;
  }

  if (Platform.OS === "android") {
    return ANDROID_CLIENT_ID;
  }

  return WEB_CLIENT_ID;
}

/**
 * iOS requires the reversed client ID as the callback scheme (registered
 * in app.json). Android returns through the app's own package scheme.
 */
export function googleRedirectUri() {
  if (Platform.OS === "ios") {
    const reversed = `com.googleusercontent.apps.${IOS_CLIENT_ID.replace(
      /\.apps\.googleusercontent\.com$/,
      "",
    )}`;

    return `${reversed}:/oauthredirect`;
  }

  return "com.timae.app:/oauthredirect";
}

export const GOOGLE_SECURE_KEYS = {
  refreshToken: "timae.google-calendar.refresh-token",
  accessToken: "timae.google-calendar.access-token",
  accountEmail: "timae.google-calendar.account-email",
} as const;
