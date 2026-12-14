import * as AuthSession from "expo-auth-session";
import { TokenTypeHint } from "expo-auth-session";
import * as SecureStore from "expo-secure-store";

import {
  GOOGLE_CALENDAR_SCOPES,
  GOOGLE_DISCOVERY,
  GOOGLE_SECURE_KEYS,
  googleClientId,
  googleRedirectUri,
} from "../constants/google.constants";

/**
 * Google authorization for Calendar access.
 *
 * This is separate from the Supabase sign-in: it asks Google directly for
 * offline calendar access, keeps the refresh token in the device
 * keychain, and never sends those tokens to Supabase.
 */

type StoredAccessToken = {
  token: string;
  expiresAt: number;
};

async function storeTokens(tokens: {
  accessToken?: string | null;
  refreshToken?: string | null;
  expiresIn?: number | null;
}) {
  if (tokens.refreshToken) {
    await SecureStore.setItemAsync(
      GOOGLE_SECURE_KEYS.refreshToken,
      tokens.refreshToken,
    );
  }

  if (tokens.accessToken) {
    const stored: StoredAccessToken = {
      token: tokens.accessToken,
      expiresAt: Date.now() + (tokens.expiresIn ?? 3600) * 1000,
    };

    await SecureStore.setItemAsync(
      GOOGLE_SECURE_KEYS.accessToken,
      JSON.stringify(stored),
    );
  }
}

export async function isGoogleCalendarConnected() {
  const refreshToken = await SecureStore.getItemAsync(
    GOOGLE_SECURE_KEYS.refreshToken,
  );

  return Boolean(refreshToken);
}

export async function getGoogleAccountEmail() {
  return SecureStore.getItemAsync(GOOGLE_SECURE_KEYS.accountEmail);
}

/**
 * Run the consent flow and keep the resulting tokens.
 *
 * Returns the connected account's email (`null` if Google did not
 * return one), or `null` when the person closes the consent sheet.
 */
export async function connectGoogleCalendar(): Promise<{
  email: string | null;
} | null> {
  const clientId = googleClientId();

  if (!clientId) {
    throw new Error("Google client ID is missing");
  }

  const redirectUri = googleRedirectUri();
  const request = new AuthSession.AuthRequest({
    clientId,
    redirectUri,
    scopes: GOOGLE_CALENDAR_SCOPES,
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
    // `offline` + `consent` is what makes Google return a refresh token.
    extraParams: {
      access_type: "offline",
      prompt: "consent",
    },
  });

  const result = await request.promptAsync(GOOGLE_DISCOVERY);

  if (result.type !== "success") {
    return null;
  }

  if (!result.params.code) {
    throw new Error(result.params.error ?? "No authorization code");
  }

  const tokens = await AuthSession.exchangeCodeAsync(
    {
      clientId,
      code: result.params.code,
      redirectUri,
      extraParams: request.codeVerifier
        ? { code_verifier: request.codeVerifier }
        : undefined,
    },
    GOOGLE_DISCOVERY,
  );

  await storeTokens(tokens);

  let email: string | null = null;

  try {
    const info = await AuthSession.fetchUserInfoAsync(
      { accessToken: tokens.accessToken },
      GOOGLE_DISCOVERY,
    );
    email = typeof info.email === "string" ? info.email : null;
  } catch {
    // The email is only used for the connected label.
  }

  if (email) {
    await SecureStore.setItemAsync(GOOGLE_SECURE_KEYS.accountEmail, email);
  }

  return { email };
}

/**
 * A valid access token, refreshed from the stored refresh token when the
 * cached one is near expiry. Returns `null` when not connected.
 */
export async function getGoogleAccessToken(): Promise<string | null> {
  const cached = await SecureStore.getItemAsync(
    GOOGLE_SECURE_KEYS.accessToken,
  );

  if (cached) {
    try {
      const parsed = JSON.parse(cached) as StoredAccessToken;

      if (parsed.expiresAt > Date.now() + 60_000) {
        return parsed.token;
      }
    } catch {
      // Corrupt cache; fall through to a refresh.
    }
  }

  const refreshToken = await SecureStore.getItemAsync(
    GOOGLE_SECURE_KEYS.refreshToken,
  );

  if (!refreshToken) {
    return null;
  }

  const refreshed = await AuthSession.refreshAsync(
    { clientId: googleClientId(), refreshToken },
    GOOGLE_DISCOVERY,
  );

  await storeTokens(refreshed);

  return refreshed.accessToken;
}

/** Forget the connection and revoke the refresh token at Google. */
export async function disconnectGoogleCalendar() {
  const refreshToken = await SecureStore.getItemAsync(
    GOOGLE_SECURE_KEYS.refreshToken,
  );

  if (refreshToken) {
    try {
      await AuthSession.revokeAsync(
        {
          token: refreshToken,
          tokenTypeHint: TokenTypeHint.RefreshToken,
        },
        GOOGLE_DISCOVERY,
      );
    } catch {
      // Offline or already revoked; local cleanup still runs.
    }
  }

  await Promise.all([
    SecureStore.deleteItemAsync(GOOGLE_SECURE_KEYS.refreshToken),
    SecureStore.deleteItemAsync(GOOGLE_SECURE_KEYS.accessToken),
    SecureStore.deleteItemAsync(GOOGLE_SECURE_KEYS.accountEmail),
  ]);
}
