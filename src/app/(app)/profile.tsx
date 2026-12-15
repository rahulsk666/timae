import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ScreenHeader } from "@/components/screen-header";
import { TextField } from "@/components/text-field";
import { appCopy } from "@/lib/appcopy";
import { useAuthState } from "@/modules/auth/hooks/auth.hook";
import { ProfileAvatar } from "@/modules/profile/components/profile-avatar";
import {
  useProfile,
  useUpdateAvatar,
  useUpdateProfile,
} from "@/modules/profile/hooks/profile.hooks";
import {
  profileSchema,
  type ProfileInput,
} from "@/modules/profile/schema/profile.schema";
import { pickAvatar } from "@/modules/profile/services/avatar.service";
import { colors, radius, spacing, typography } from "@/theme";

type FieldErrors = Partial<Record<keyof ProfileInput, string>>;

function issuesToFieldErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): FieldErrors {
  const errors: FieldErrors = {};

  for (const issue of issues) {
    const field = issue.path[0];

    if (field === "displayName" || field === "username" || field === "bio") {
      errors[field] ??= issue.message;
    }
  }

  return errors;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { email } = useAuthState();
  const profile = useProfile();
  const update = useUpdateProfile();
  const avatar = useUpdateAvatar();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [removeConfirm, setRemoveConfirm] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const busy = update.isPending || avatar.isPending;
  const bannerError = photoError ?? update.error ?? avatar.error;

  // Seed the form once per loaded profile. Later refetches (for example
  // after a save) must not overwrite what is being typed.
  const seededFor = useRef<string | null>(null);

  useEffect(() => {
    const loaded = profile.data;

    if (!loaded || seededFor.current === loaded.id) {
      return;
    }

    seededFor.current = loaded.id;
    setDisplayName(loaded.display_name ?? "");
    setUsername(loaded.username ?? "");
    setBio(loaded.bio ?? "");
  }, [profile.data]);

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: undefined } : prev,
    );
    update.clearError();
  };

  const handleSave = async () => {
    if (busy) {
      return;
    }

    const parsed = profileSchema.safeParse({ displayName, username, bio });

    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    setFieldErrors({});
    setPhotoError(null);
    avatar.clearError();

    try {
      await update.save(parsed.data);
      router.back();
    } catch {
      // The mapped message renders in the banner below.
    }
  };

  const handlePickAvatar = async () => {
    if (busy) {
      return;
    }

    setPhotoError(null);
    avatar.clearError();
    update.clearError();

    let picked: Awaited<ReturnType<typeof pickAvatar>>;

    try {
      picked = await pickAvatar();
    } catch {
      setPhotoError(appCopy.profile.photoFailed);
      return;
    }

    if (!picked) {
      return;
    }

    try {
      await avatar.change({ type: "upload", bytes: picked.bytes });
    } catch {
      // The hook maps the upload failure into `avatar.error`.
    }
  };

  const handleRemoveAvatar = async () => {
    setRemoveConfirm(false);
    setPhotoError(null);
    avatar.clearError();

    try {
      await avatar.change({ type: "remove" });
    } catch {
      // The hook maps the failure into `avatar.error`.
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={appCopy.common.back}
            hitSlop={spacing[3]}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons
              name="arrow-back"
              size={20}
              color={colors.textSecondary}
            />
          </Pressable>

          <ScreenHeader
            title={appCopy.profile.title}
            subtitle={appCopy.profile.subtitle}
          />

          <View style={styles.identity}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={appCopy.profile.changePhoto}
              accessibilityState={{ disabled: busy, busy: avatar.isPending }}
              disabled={busy}
              onPress={() => {
                void handlePickAvatar();
              }}
              style={({ pressed }) => [
                styles.avatarButton,
                pressed && styles.pressed,
              ]}
            >
              <ProfileAvatar
                path={profile.data?.avatar_path}
                name={profile.data?.display_name ?? email}
                size={72}
              />
              <View style={styles.avatarBadge}>
                {avatar.isPending ? (
                  <ActivityIndicator
                    size="small"
                    color={colors.textInverse}
                  />
                ) : (
                  <Ionicons
                    name="camera"
                    size={14}
                    color={colors.textInverse}
                  />
                )}
              </View>
            </Pressable>

            <View style={styles.identityText}>
              <Text style={styles.identityName} numberOfLines={1}>
                {displayName || email || appCopy.profile.fallbackName}
              </Text>
              <Text style={styles.identityUsername} numberOfLines={1}>
                {username ? `@${username}` : appCopy.profile.noUsername}
              </Text>
            </View>

            {profile.data?.avatar_path ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={appCopy.profile.removePhoto}
                disabled={busy}
                hitSlop={spacing[2]}
                onPress={() => setRemoveConfirm(true)}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Ionicons
                  name="trash-outline"
                  size={20}
                  color={colors.textTertiary}
                />
              </Pressable>
            ) : null}
          </View>

          {bannerError ? (
            <View style={styles.banner}>
              <Text style={styles.bannerText}>{bannerError}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <TextField
              label={appCopy.profile.displayNameLabel}
              value={displayName}
              onChangeText={(value) => {
                setDisplayName(value);
                clearFieldError("displayName");
              }}
              error={fieldErrors.displayName}
              placeholder={appCopy.profile.displayNamePlaceholder}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              editable={!busy}
            />

            <TextField
              label={appCopy.profile.usernameLabel}
              value={username}
              onChangeText={(value) => {
                setUsername(value);
                clearFieldError("username");
              }}
              error={fieldErrors.username}
              placeholder={appCopy.profile.usernamePlaceholder}
              hint={appCopy.profile.usernameHint}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              editable={!busy}
            />

            <TextField
              label={appCopy.profile.bioLabel}
              value={bio}
              onChangeText={(value) => {
                setBio(value);
                clearFieldError("bio");
              }}
              error={fieldErrors.bio}
              placeholder={appCopy.profile.bioPlaceholder}
              multiline
              textAlignVertical="top"
              editable={!busy}
            />

            <Button
              title={appCopy.profile.saveAction}
              loading={update.isPending}
              disabled={busy}
              onPress={() => {
                void handleSave();
              }}
              style={styles.saveButton}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={removeConfirm}
        title={appCopy.profile.removePhotoTitle}
        body={appCopy.profile.removePhotoBody}
        onClose={() => setRemoveConfirm(false)}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setRemoveConfirm(false),
          },
          {
            label: appCopy.profile.removePhotoAction,
            variant: "danger",
            loading: avatar.isPending,
            onPress: () => {
              void handleRemoveAvatar();
            },
          },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[10],
    gap: spacing[5],
  },
  backButton: {
    alignSelf: "flex-start",
    width: 40,
    height: 40,
    marginLeft: -spacing[2],
    marginBottom: -spacing[2],
    alignItems: "flex-start",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
  },
  avatarButton: {
    borderRadius: radius.full,
  },
  avatarBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
  },
  pressed: {
    opacity: 0.7,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  identityName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  identityUsername: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  banner: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    backgroundColor: colors.dangerSoft,
  },
  bannerText: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
  form: {
    gap: spacing[5],
  },
  saveButton: {
    marginTop: spacing[1],
  },
});
