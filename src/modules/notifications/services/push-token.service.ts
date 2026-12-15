import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { getDatabase } from "@/db";
import { appCopy } from "@/lib/appcopy";
import { supabase } from "@/lib/supabase/client";

import { getNotificationPermission } from "./notification.service";

const cacheKey = (userId: string) => `push_token:${userId}`;

async function readCachedToken(userId: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    cacheKey(userId),
  );

  return row?.value ?? null;
}

async function writeCachedToken(userId: string, token: string | null) {
  const db = await getDatabase();

  if (!token) {
    await db.runAsync(
      "DELETE FROM app_settings WHERE key = ?",
      cacheKey(userId),
    );
    return;
  }

  await db.runAsync(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
    cacheKey(userId),
    token,
    new Date().toISOString(),
  );
}

function platform(): "ios" | "android" | "web" {
  if (Platform.OS === "ios") {
    return "ios";
  }

  if (Platform.OS === "android") {
    return "android";
  }

  return "web";
}

/**
 * The Expo push token for this install, or `null` when it cannot exist
 * (simulator, missing EAS project id, changed permissions).
 */
export async function getExpoPushToken(): Promise<string | null> {
  if (!Device.isDevice) {
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    return null;
  }

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });

  return data;
}

async function removeTokenRow(token: string) {
  await supabase.from("notification_tokens").delete().eq("token", token);
}

/**
 * Registers this install's push token for the account, replacing the
 * cached one when the OS rotated it. No-op without permission or on a
 * simulator. Called on app entry and on token rotation.
 */
export async function syncPushToken(userId: string): Promise<string | null> {
  if (!(await getNotificationPermission()).granted) {
    return null;
  }

  const token = await getExpoPushToken();

  if (!token) {
    return null;
  }

  const previous = await readCachedToken(userId);

  if (previous && previous !== token) {
    await removeTokenRow(previous).catch(() => {
      // The old row is harmless if the delete fails.
    });
  }

  const { error } = await supabase.from("notification_tokens").upsert(
    {
      user_id: userId,
      token,
      platform: platform(),
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "user_id,token" },
  );

  if (error) {
    throw error;
  }

  await writeCachedToken(userId, token);

  return token;
}

/** Revokes delivery for this install (sign-out). */
export async function clearPushToken(userId: string) {
  const token = await readCachedToken(userId);

  if (token) {
    await removeTokenRow(token).catch(() => {
      // The server row expires with the account if this fails.
    });
  }

  await writeCachedToken(userId, null);
}

/** Self-send through `send-push`; false when nothing was delivered. */
export async function sendTestPush() {
  const { data, error } = await supabase.functions.invoke("send-push", {
    body: {
      title: appCopy.notifications.testTitle,
      body: appCopy.notifications.testBody,
      url: "/",
    },
  });

  if (error) {
    return false;
  }

  return ((data as { sent?: number } | null)?.sent ?? 0) > 0;
}
