import { z } from "zod";

import { appCopy } from "@/lib/appcopy";

/**
 * Same limits as the `profiles` table constraints: display name 1-80,
 * username `^[a-z0-9_]{3,30}$` (optional), bio up to 500.
 */
export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, appCopy.profile.displayNameRequired)
    .max(80, appCopy.profile.displayNameTooLong),

  username: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (value) => value === "" || /^[a-z0-9_]{3,30}$/.test(value),
      appCopy.profile.usernameInvalid,
    ),

  bio: z.string().trim().max(500, appCopy.profile.bioTooLong),
});

export type ProfileInput = z.infer<typeof profileSchema>;
