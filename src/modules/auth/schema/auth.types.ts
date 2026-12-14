export type AuthStatus = "loading" | "signedOut" | "authenticated";

export type AuthUser = {
  id: string;
  email: string | null;
};
