import type { Session } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { appCopy } from "@/lib/appcopy";
import { supabase } from "@/lib/supabase";

export type OAuthProvider = "apple" | "google";

export type ProviderSignInResult = {
  session: Session;
} | null;

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  return data.session;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    throw error;
  }

  return data;
}

function readCallbackParams(url: string) {
  const parsed = new URL(url);
  // Supabase's implicit flow returns tokens in the fragment; error
  // details can arrive in either the query string or the fragment.
  const source = parsed.hash ? parsed.hash.slice(1) : parsed.search.slice(1);

  return new URLSearchParams(source);
}

/**
 * Turn the URL the auth browser landed on into a Supabase session.
 * Shared by sign-in and identity linking because both finish the same
 * way: validate the callback, then hand the tokens to the client.
 */
async function completeOAuthCallback(url: string): Promise<Session | null> {
  const params = readCallbackParams(url);
  const callbackError =
    params.get("error_description") ?? params.get("error");

  if (callbackError) {
    throw new Error(callbackError);
  }

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");

  if (!accessToken || !refreshToken) {
    throw new Error(appCopy.authErrors.oauthIncomplete);
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

  if (sessionError) {
    throw sessionError;
  }

  return sessionData.session;
}

/** Run the browser sheet for an OAuth URL. `null` means dismissed. */
async function openOAuthSession(url: string, redirectTo: string) {
  const result = await WebBrowser.openAuthSessionAsync(url, redirectTo);

  if (result.type !== "success") {
    return null;
  }

  return completeOAuthCallback(result.url);
}

/**
 * Run a browser-based OAuth sign-in and hand the returned tokens to the
 * Supabase client. Returns `null` when the person dismisses the sheet.
 */
export async function signInWithProvider(
  provider: OAuthProvider,
): Promise<ProviderSignInResult> {
  const redirectTo = Linking.createURL("auth/callback");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    throw error;
  }

  if (!data.url) {
    throw new Error(appCopy.authErrors.oauthStartFailed);
  }

  const session = await openOAuthSession(data.url, redirectTo);

  return session ? { session } : null;
}

export type UserIdentity = {
  provider: string;
  email: string | null;
};

/**
 * Attach another provider to the signed-in account. Used from
 * Settings when automatic linking by verified email did not connect
 * the two identities (for example an Apple private relay address).
 */
export async function linkProvider(provider: OAuthProvider): Promise<void> {
  const redirectTo = Linking.createURL("auth/callback");

  const { data, error } = await supabase.auth.linkIdentity({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) {
    throw error;
  }

  if (!data.url) {
    throw new Error(appCopy.authErrors.oauthStartFailed);
  }

  await openOAuthSession(data.url, redirectTo);
}

/**
 * Providers currently attached to the signed-in account. A failed call
 * is surfaced to Settings, which shows the last known state instead.
 */
export async function listIdentities(): Promise<UserIdentity[]> {
  const { data, error } = await supabase.auth.getUserIdentities();

  if (error) {
    throw error;
  }

  return data.identities.map((identity) => ({
    provider: identity.provider,
    email: identity.identity_data?.email ?? null,
  }));
}


export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}

/**
 * Subscribe to Supabase auth state changes.
 * Returns an unsubscribe function.
 */
export function subscribeToAuthStateChanges(
  callback: (session: Session | null) => void,
) {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session);
  });

  return () => {
    subscription.unsubscribe();
  };
}

/**
 * Start/stop automatic session refreshing (see AppState handling in the
 * auth provider — Supabase recommends pausing refresh in the background).
 */
export function setAutoRefreshEnabled(enabled: boolean) {
  if (enabled) {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
}
