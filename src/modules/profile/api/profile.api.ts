import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

import {
  AVATAR_BUCKET,
  AVATAR_SIGNED_URL_TTL_SECONDS,
} from "../constants/profile.constants";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

/** The columns the owner may write; `role` is never sent from the client. */
export type ProfileUpdate = Partial<
  Pick<Profile, "display_name" | "username" | "bio" | "avatar_path">
>;

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    throw error;
  }

  return data;
}

export async function updateProfile(
  userId: string,
  patch: ProfileUpdate,
): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Uploads a new avatar under a fresh path, points the profile at it and
 * then removes the previous object. A fresh path avoids stale caches.
 */
export async function uploadAvatar(
  userId: string,
  bytes: ArrayBuffer,
  previousPath: string | null,
): Promise<Profile> {
  const path = `${userId}/${Date.now()}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, bytes, { contentType: "image/jpeg", upsert: false });

  if (uploadError) {
    throw uploadError;
  }

  try {
    const profile = await updateProfile(userId, { avatar_path: path });

    if (previousPath) {
      // Best effort: an orphaned object is harmless, a broken row is not.
      await supabase.storage.from(AVATAR_BUCKET).remove([previousPath]);
    }

    return profile;
  } catch (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    throw error;
  }
}

/** Clears `avatar_path` first, then deletes the stored object. */
export async function deleteAvatar(
  userId: string,
  path: string | null,
): Promise<Profile> {
  const profile = await updateProfile(userId, { avatar_path: null });

  if (path) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  }

  return profile;
}

/**
 * The avatars bucket is private, so the owner reads their photo through
 * a short-lived signed URL instead of a public path.
 */
export async function createAvatarSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(path, AVATAR_SIGNED_URL_TTL_SECONDS);

  if (error) {
    throw error;
  }

  return data.signedUrl;
}
