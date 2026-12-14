export const identityKeys = {
  linked: (userId: string | null) =>
    ["auth", "identities", userId ?? "none"] as const,
};
