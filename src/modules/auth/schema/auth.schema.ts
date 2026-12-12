import { z } from "zod";

import { appCopy } from "@/lib/appcopy";

import { AUTH_CONSTANTS } from "../constants/auth.constants";

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, appCopy.validation.emailRequired)
    .email(appCopy.validation.emailInvalid),

  password: z
    .string()
    .min(
      AUTH_CONSTANTS.MIN_PASSWORD_LENGTH,
      appCopy.validation.passwordTooShort(
        AUTH_CONSTANTS.MIN_PASSWORD_LENGTH,
      ),
    ),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, appCopy.validation.emailRequired)
      .email(appCopy.validation.emailInvalid),

    password: z
      .string()
      .min(
        AUTH_CONSTANTS.MIN_PASSWORD_LENGTH,
        appCopy.validation.passwordTooShort(
          AUTH_CONSTANTS.MIN_PASSWORD_LENGTH,
        ),
      ),

    confirmPassword: z
      .string()
      .min(1, appCopy.validation.confirmPasswordRequired),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: appCopy.validation.passwordsDoNotMatch,
    path: ["confirmPassword"],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;
