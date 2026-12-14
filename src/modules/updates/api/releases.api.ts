import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];

export type AppRelease = Tables["app_releases"]["Row"];

export type ReleasePlatform = "ios" | "android" | "web";

/** The platform key used by `app_releases`, or `null` elsewhere. */
export function releasePlatform(): ReleasePlatform | null {
  if (
    Platform.OS === "ios" ||
    Platform.OS === "android" ||
    Platform.OS === "web"
  ) {
    return Platform.OS;
  }

  return null;
}

/**
 * Read the public update policy. This is the only Supabase call in the
 * app that works without a session, so the gate also covers the welcome
 * screen.
 */
export async function fetchRelease(
  platform: ReleasePlatform,
): Promise<AppRelease | null> {
  const { data, error } = await supabase
    .from("app_releases")
    .select("*")
    .eq("platform", platform)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
