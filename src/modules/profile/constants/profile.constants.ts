/** Private bucket that holds one avatar per account, under `{userId}/`. */
export const AVATAR_BUCKET = "avatars";

/** One hour; the signed URL is refreshed well before it expires. */
export const AVATAR_SIGNED_URL_TTL_SECONDS = 60 * 60;

export const profileKeys = {
  all: ["profile"] as const,
  me: (userId: string | null) => ["profile", "me", userId] as const,
  avatar: (path: string | null) => ["profile", "avatar", path] as const,
};
