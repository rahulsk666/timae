export const statsKeys = {
  all: ["stats"] as const,
  me: (userId: string | null) => ["stats", "me", userId] as const,
};
