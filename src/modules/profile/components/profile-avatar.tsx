import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { appCopy } from "@/lib/appcopy";
import { colors, typography } from "@/theme";

import { useAvatarUrl } from "../hooks/profile.hooks";

type ProfileAvatarProps = {
  path?: string | null;
  name?: string | null;
  size?: number;
};

/** First letters of the first two words, or "?" when there is no name. */
function initials(name: string | null | undefined) {
  const trimmed = name?.trim();

  if (!trimmed) {
    return "?";
  }

  return (
    trimmed
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/**
 * Round avatar. Falls back to initials while the signed URL loads, when
 * the account has no photo, or when the upload is unreachable.
 */
export function ProfileAvatar({ path, name, size = 56 }: ProfileAvatarProps) {
  const avatar = useAvatarUrl(path);
  const dimension = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[styles.container, dimension]}>
      {avatar.data ? (
        <Image
          source={{ uri: avatar.data }}
          style={dimension}
          contentFit="cover"
          accessibilityLabel={appCopy.profile.avatarAccessibilityLabel}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: size * 0.36 }]}>
          {initials(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: colors.primarySoft,
  },
  initials: {
    ...typography.title,
    color: colors.primary,
  },
});
