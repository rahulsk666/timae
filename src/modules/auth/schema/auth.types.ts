export type AuthStatus = "loading" | "guest" | "authenticated";

export type AuthUser = {
  id: string;
  email: string | null;
};
