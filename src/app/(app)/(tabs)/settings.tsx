import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ScreenHeader } from "@/components/screen-header";
import { getDatabase } from "@/db";
import { appCopy } from "@/lib/appcopy";
import { formatLastSynced } from "@/lib/date";
import { formatBytes } from "@/lib/format";
import { useDeleteAccount } from "@/modules/account/hooks/delete-account.hook";
import { useExportData } from "@/modules/account/hooks/export.hook";
import { useAuthState, useSignOut } from "@/modules/auth/hooks/auth.hook";
import {
  useLinkedProviders,
  useLinkProvider,
} from "@/modules/auth/hooks/identity.hook";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useGuestWorkspace } from "@/modules/auth/hooks/workspace.hook";
import { CalendarPicker } from "@/modules/calendar/components/calendar-picker";
import {
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useGoogleCalendars,
  useGoogleConnection,
  useToggleGoogleCalendar,
} from "@/modules/calendar/hooks/google-calendar.hooks";
import { JOURNAL_NUDGE_TIMES } from "@/modules/notifications/constants/notification.constants";
import {
  useNotificationPermission,
  useNotificationPrefs,
  useUpdateNotificationPrefs,
} from "@/modules/notifications/hooks/notification.hooks";
import {
  cancelAllTimaeNotifications,
  openNotificationSettings,
  reconcileLocalNotifications,
  scheduleTestNotification,
} from "@/modules/notifications/services/notification.service";
import { DEFAULT_NOTIFICATION_PREFS } from "@/modules/notifications/services/notification-prefs.service";
import { sendTestPush } from "@/modules/notifications/services/push-token.service";
import { ProfileAvatar } from "@/modules/profile/components/profile-avatar";
import { useProfile } from "@/modules/profile/hooks/profile.hooks";
import { useStats } from "@/modules/stats/hooks/stats.hooks";
import {
  adoptGuestWorkspace,
  clearLocalData,
  syncNow,
  writeDataMode,
  type DataMode,
} from "@/sync";
import { useSyncOverview } from "@/sync/hooks";
import { colors, radius, spacing, typography } from "@/theme";

type IdentityRowProps = {
  label: string;
  connected: boolean;
  actionLabel?: string;
  pending?: boolean;
  onConnect?: () => void;
};

function IdentityRow({
  label,
  connected,
  actionLabel,
  pending = false,
  onConnect,
}: IdentityRowProps) {
  return (
    <View style={styles.identityRow}>
      <Text style={styles.identityName}>{label}</Text>
      {connected ? (
        <Text style={styles.identityConnected}>
          {appCopy.identities.connected}
        </Text>
      ) : actionLabel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: pending, busy: pending }}
          disabled={pending}
          hitSlop={spacing[2]}
          onPress={onConnect}
        >
          <Text style={styles.identityAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

type ModeOptionProps = {
  label: string;
  body: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
};

function ModeOption({
  label,
  body,
  selected,
  disabled,
  onPress,
}: ModeOptionProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.modeOption,
        pressed && !disabled && styles.modeOptionPressed,
      ]}
    >
      <View style={styles.modeText}>
        <Text style={styles.modeLabel}>{label}</Text>
        <Text style={styles.cardBody}>{body}</Text>
      </View>
      <Ionicons
        name={selected ? "checkmark-circle" : "ellipse-outline"}
        size={22}
        color={selected ? colors.primary : colors.textTertiary}
        accessibilityLabel={
          selected ? appCopy.settings.modeSelectedAccessibilityLabel : undefined
        }
      />
    </Pressable>
  );
}

type StatTileProps = {
  value: number | undefined;
  label: string;
};

function StatTile({ value, label }: StatTileProps) {
  return (
    <View style={styles.statTile}>
      <Text style={styles.statValue}>{value ?? "–"}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

type ToggleRowProps = {
  label: string;
  body: string;
  value: boolean;
  disabled?: boolean;
  onValueChange: (value: boolean) => void;
};

function ToggleRow({
  label,
  body,
  value,
  disabled,
  onValueChange,
}: ToggleRowProps) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={styles.modeLabel}>{label}</Text>
        <Text style={styles.cardBody}>{body}</Text>
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.primary }}
      />
    </View>
  );
}

/** `20:00` -> `8:00 PM`. */
function timeLabel(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;

  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

type SignOutStep = "choose" | "discard" | "deviceDelete" | null;

export default function SettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { userId, email } = useAuthState();
  const signOut = useSignOut();
  const overview = useSyncOverview();
  const identities = useLinkedProviders();
  const link = useLinkProvider();
  const guestWorkspace = useGuestWorkspace();
  const googleConnection = useGoogleConnection();
  const googleCalendars = useGoogleCalendars(
    googleConnection.data?.connected ?? false,
  );
  const connectGoogle = useConnectGoogleCalendar();
  const disconnectGoogle = useDisconnectGoogleCalendar();
  const toggleGoogleCalendar = useToggleGoogleCalendar();
  const profile = useProfile();
  const stats = useStats();
  const exportState = useExportData();
  const deleteAccountState = useDeleteAccount();
  const notificationPrefs = useNotificationPrefs();
  const updateNotificationPrefs = useUpdateNotificationPrefs();
  const { permission, request } = useNotificationPermission();

  const prefs = notificationPrefs.data ?? DEFAULT_NOTIFICATION_PREFS;

  const [googlePickerOpen, setGooglePickerOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [merging, setMerging] = useState(false);
  const [modeSwitching, setModeSwitching] = useState(false);
  const [modeConfirm, setModeConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [signOutStep, setSignOutStep] = useState<SignOutStep>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const mode = overview.dataMode;
  const isDeviceOnly = mode === "device";
  const guestCounts = guestWorkspace.data;
  const hasGuestRows = Boolean(guestCounts && guestCounts.total > 0);
  const guestSummary = guestCounts
    ? `${guestCounts.todos} ${appCopy.merge.todos} · ${guestCounts.journal} ${appCopy.merge.journal} · ${guestCounts.events} ${appCopy.merge.events}`
    : "";

  const pendingLabel =
    overview.pending === 0
      ? appCopy.settings.pendingNone
      : overview.pending === 1
        ? `1 ${appCopy.settings.pendingSingular}`
        : `${overview.pending} ${appCopy.settings.pendingPlural}`;

  const statusLabel = isDeviceOnly
    ? appCopy.settings.syncStatusDeviceOnly
    : overview.phase === "syncing"
      ? appCopy.settings.syncStatusSyncing
      : overview.phase === "offline"
        ? appCopy.settings.syncStatusOffline
        : overview.phase === "error"
          ? appCopy.settings.syncStatusError
          : overview.pending > 0
            ? appCopy.settings.syncStatusPending
            : overview.lastSyncedAt
              ? appCopy.settings.syncStatusSynced
              : appCopy.settings.syncNever;

  const handleSync = async () => {
    if (!userId || syncing || isDeviceOnly) {
      return;
    }

    setSyncing(true);

    try {
      await syncNow(userId);
    } catch {
      // The store keeps the failure message for the card below.
    } finally {
      setSyncing(false);
    }
  };

  const persistMode = async (next: DataMode) => {
    if (!userId || modeSwitching || next === mode) {
      return;
    }

    setModeSwitching(true);
    setStorageError(null);

    try {
      const db = await getDatabase();
      await writeDataMode(db, userId, next);

      // Switching back to Cloud uploads anything queued while sync was
      // off, then pulls the account's cloud changes.
      if (next === "cloud") {
        await syncNow(userId);
      }

      await queryClient.invalidateQueries();
    } catch {
      setStorageError(appCopy.syncErrors.failed);
    } finally {
      setModeSwitching(false);
      setModeConfirm(false);
    }
  };

  const chooseMode = (next: DataMode) => {
    if (!userId || modeSwitching || next === mode) {
      return;
    }

    if (next === "device") {
      setModeConfirm(true);
      return;
    }

    void persistMode("cloud");
  };

  const handleClearLocalData = async () => {
    if (!userId || clearing) {
      return;
    }

    setClearing(true);
    setStorageError(null);

    try {
      await clearLocalData(userId);
      await cancelAllTimaeNotifications();
      setClearConfirm(false);
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : appCopy.storageErrors.failed,
      );
    } finally {
      setClearing(false);
    }
  };

  const handleMergeGuestData = async () => {
    if (!userId || merging) {
      return;
    }

    setMerging(true);

    try {
      const db = await getDatabase();
      await adoptGuestWorkspace(db, userId);
      await queryClient.invalidateQueries();
      await syncNow(userId);
    } catch {
      // Adoption is idempotent; the card stays until it succeeds. A
      // sync failure is reported by the sync card.
    } finally {
      setMerging(false);
    }
  };

  const finishSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);

    try {
      await cancelAllTimaeNotifications();
      await signOut.signOut();
      setSignOutStep(null);
    } catch {
      setSignOutStep(null);
      setSignOutError(appCopy.authErrors.fallback);
    } finally {
      setSigningOut(false);
    }
  };

  const removeCopyAndSignOut = async () => {
    if (!userId || signingOut) {
      return;
    }

    // Without a cloud copy, removing the rows here is permanent.
    if (isDeviceOnly) {
      setSignOutStep("deviceDelete");
      return;
    }

    setSigningOut(true);
    setSignOutError(null);

    try {
      // Upload anything pending before deleting the local copy. If the
      // upload cannot finish, ask before discarding those changes.
      if (overview.pending > 0) {
        try {
          await syncNow(userId);
        } catch {
          setSignOutStep("discard");
          return;
        }
      }

      await clearLocalData(userId, { syncFirst: false });
      await cancelAllTimaeNotifications();
      await signOut.signOut();
      setSignOutStep(null);
    } catch (error) {
      setSignOutStep(null);
      setSignOutError(
        error instanceof Error ? error.message : appCopy.storageErrors.failed,
      );
    } finally {
      setSigningOut(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!userId || deletingAccount) {
      return;
    }

    setDeletingAccount(true);
    setDeleteAccountConfirm(false);

    try {
      await deleteAccountState.remove();
    } catch {
      // The hook keeps the message for the card below.
      setDeletingAccount(false);
      return;
    }

    // The account is gone in the cloud; local cleanup is best effort.
    try {
      await clearLocalData(userId, {
        syncFirst: false,
        discardPending: true,
      });
    } catch {
      // Signing out hides the rows anyway.
    }

    try {
      await cancelAllTimaeNotifications();
    } catch {
      // Reminders reconcile on the next launch.
    }

    try {
      await signOut.signOut();
    } catch {
      // The session is already invalid server-side.
      useAuthStore.getState().setSignedOut();
    }

    setDeletingAccount(false);
  };

  const handleNotificationToggle = async (
    key: "events" | "todos" | "journalNudge",
    value: boolean,
  ) => {
    if (value && !permission?.granted) {
      const next = await request();

      if (!next?.granted) {
        return;
      }
    }

    updateNotificationPrefs.mutate({ [key]: value });
  };

  const handleTestNotification = async () => {
    // Push reaches the device even when the app is backgrounded; fall
    // back to a local notification without push credentials.
    const pushed = await sendTestPush().catch(() => false);

    if (!pushed) {
      await scheduleTestNotification();
    }
  };

  const handleEnableNotifications = async () => {
    if (permission && !permission.granted && !permission.canAskAgain) {
      await openNotificationSettings();
      return;
    }

    const next = await request();

    if (next?.granted && userId) {
      void reconcileLocalNotifications(userId);
    }
  };

  const deleteAndSignOut = async () => {
    if (!userId || signingOut) {
      return;
    }

    setSigningOut(true);
    setSignOutError(null);

    try {
      await clearLocalData(userId, {
        syncFirst: false,
        discardPending: true,
      });
      await cancelAllTimaeNotifications();
      await signOut.signOut();
      setSignOutStep(null);
    } catch (error) {
      setSignOutStep(null);
      setSignOutError(
        error instanceof Error ? error.message : appCopy.storageErrors.failed,
      );
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title={appCopy.settings.title}
          subtitle={appCopy.settings.subtitle}
        />

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {appCopy.settings.accountSection}
          </Text>

          <View style={styles.card}>
            {userId ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={appCopy.profile.editAction}
                  onPress={() => router.push("/profile")}
                  style={({ pressed }) => [
                    styles.profileRow,
                    pressed && styles.profileRowPressed,
                  ]}
                >
                  <ProfileAvatar
                    path={profile.data?.avatar_path}
                    name={profile.data?.display_name ?? email}
                    size={48}
                  />
                  <View style={styles.profileText}>
                    <Text style={styles.profileDisplayName} numberOfLines={1}>
                      {profile.data?.display_name ??
                        appCopy.profile.fallbackName}
                    </Text>
                    <Text style={styles.profileUsername} numberOfLines={1}>
                      {profile.data?.username
                        ? `@${profile.data.username}`
                        : appCopy.profile.noUsername}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.textTertiary}
                  />
                </Pressable>

                <Text style={styles.cardLabel}>
                  {appCopy.settings.signedInAs}
                </Text>
                <Text style={styles.cardValue}>
                  {email ?? appCopy.settings.noEmail}
                </Text>
                {signOut.error ? (
                  <Text style={styles.error}>{signOut.error}</Text>
                ) : null}
                <Button
                  title={appCopy.settings.signOut}
                  variant="secondary"
                  disabled={signOut.isPending || signingOut}
                  onPress={() => {
                    setSignOutError(null);
                    setSignOutStep("choose");
                  }}
                  style={styles.cardAction}
                />
              </>
            ) : (
              <>
                <Text style={styles.cardValue}>
                  {appCopy.settings.signInRequired}
                </Text>
                <Text style={styles.cardBody}>
                  {appCopy.settings.signInRequiredBody}
                </Text>
                <Button
                  title={appCopy.settings.signIn}
                  onPress={() => router.push("/sign-in")}
                  style={styles.cardAction}
                />
              </>
            )}
          </View>

          {userId && hasGuestRows ? (
            <View style={[styles.card, styles.cardStacked]}>
              <Text style={styles.cardValue}>
                {appCopy.settings.guestDataTitle}
              </Text>
              <Text style={styles.cardBody}>
                {appCopy.settings.guestDataBody}
              </Text>
              <Text style={styles.guestSummary}>{guestSummary}</Text>
              <Button
                title={appCopy.settings.mergeGuestAction}
                variant="secondary"
                loading={merging}
                disabled={merging}
                onPress={handleMergeGuestData}
                style={styles.cardAction}
              />
            </View>
          ) : null}
        </View>

        {userId ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {appCopy.identities.section}
            </Text>

            <View style={styles.card}>
              <IdentityRow
                label={appCopy.identities.email}
                connected={identities.providers.includes("email")}
              />
              <IdentityRow
                label={appCopy.identities.google}
                connected={identities.providers.includes("google")}
                actionLabel={appCopy.identities.connect}
                pending={link.isPending}
                onConnect={() => {
                  link.link("google").catch(() => {
                    // The hook exposes a mapped message below.
                  });
                }}
              />
              {Platform.OS === "ios" &&
              identities.providers.includes("apple") ? (
                // Apple's "Hide My Email" gives a private relay address,
                // so automatic linking by verified email will not match.
                // Linking it here attaches it to the signed-in account.
                <IdentityRow label={appCopy.identities.apple} connected />
              ) : null}

              {link.error ? (
                <Text style={styles.error}>{link.error}</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {userId && !isDeviceOnly ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{appCopy.stats.section}</Text>

            <View style={styles.card}>
              <View style={styles.statsRow}>
                <StatTile
                  value={stats.data?.currentStreak}
                  label={appCopy.stats.streak}
                />
                <StatTile
                  value={stats.data?.todosCompleted}
                  label={appCopy.stats.todosCompleted}
                />
              </View>
              <View style={styles.statsRow}>
                <StatTile
                  value={stats.data?.journalEntries}
                  label={appCopy.stats.journalEntries}
                />
                <StatTile
                  value={stats.data?.activeDays}
                  label={appCopy.stats.activeDays}
                />
              </View>
              {stats.isError ? (
                <Text style={styles.error}>{appCopy.stats.unavailable}</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {userId ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {appCopy.settings.calendarsSection}
            </Text>

            <View style={styles.card}>
              <View style={styles.syncRow}>
                <Text style={styles.syncRowLabel}>
                  {appCopy.settings.googleCalendar}
                </Text>
                <Text style={styles.syncRowValue}>
                  {googleConnection.data?.connected
                    ? (googleConnection.data.email ??
                      appCopy.settings.googleConnected)
                    : appCopy.settings.googleNotConnected}
                </Text>
              </View>

              <Text style={styles.cardBody}>
                {appCopy.settings.googleCalendarBody}
              </Text>

              {googleConnection.data?.connected ? (
                <>
                  <Button
                    title={appCopy.settings.googleManage}
                    variant="secondary"
                    disabled={
                      googleCalendars.isPending ||
                      (googleCalendars.data?.length ?? 0) === 0
                    }
                    onPress={() => setGooglePickerOpen(true)}
                    style={styles.cardAction}
                  />
                  <Button
                    title={appCopy.settings.googleDisconnect}
                    variant="secondary"
                    loading={disconnectGoogle.isPending}
                    onPress={() => disconnectGoogle.mutate()}
                    style={styles.cardAction}
                  />
                </>
              ) : (
                <Button
                  title={appCopy.settings.googleConnect}
                  loading={connectGoogle.isPending}
                  onPress={() => connectGoogle.mutate()}
                  style={styles.cardAction}
                />
              )}

              {googleCalendars.isError ? (
                <Text style={styles.error}>
                  {appCopy.settings.googleCalendarsError}
                </Text>
              ) : null}
              {connectGoogle.isError ? (
                <Text style={styles.error}>
                  {appCopy.settings.googleConnectError}
                </Text>
              ) : null}
              {disconnectGoogle.isError ? (
                <Text style={styles.error}>
                  {appCopy.settings.googleDisconnectError}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {userId ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {appCopy.notifications.section}
            </Text>

            <View style={styles.card}>
              <View style={styles.syncRow}>
                <Text style={styles.syncRowLabel}>
                  {appCopy.notifications.permissionLabel}
                </Text>
                <Text style={styles.syncRowValue}>
                  {!permission
                    ? "…"
                    : permission.granted
                      ? appCopy.notifications.permissionGranted
                      : permission.status === "denied" ||
                          !permission.canAskAgain
                        ? appCopy.notifications.permissionDenied
                        : appCopy.notifications.permissionNotAsked}
                </Text>
              </View>

              <Text style={styles.cardBody}>
                {appCopy.notifications.permissionHint}
              </Text>

              <Button
                title={
                  permission?.granted
                    ? appCopy.notifications.test
                    : permission && !permission.canAskAgain
                      ? appCopy.notifications.openSettings
                      : appCopy.notifications.enable
                }
                variant="secondary"
                onPress={() => {
                  if (permission?.granted) {
                    void handleTestNotification();
                  } else {
                    void handleEnableNotifications();
                  }
                }}
                style={styles.cardAction}
              />

              <View style={styles.modeDivider} />

              <ToggleRow
                label={appCopy.notifications.eventsToggle}
                body={appCopy.notifications.eventsBody}
                value={prefs.events}
                disabled={updateNotificationPrefs.isPending}
                onValueChange={(value) => {
                  void handleNotificationToggle("events", value);
                }}
              />

              <View style={styles.modeDivider} />

              <ToggleRow
                label={appCopy.notifications.todosToggle}
                body={appCopy.notifications.todosBody}
                value={prefs.todos}
                disabled={updateNotificationPrefs.isPending}
                onValueChange={(value) => {
                  void handleNotificationToggle("todos", value);
                }}
              />

              <View style={styles.modeDivider} />

              <ToggleRow
                label={appCopy.notifications.journalToggle}
                body={appCopy.notifications.journalBody}
                value={prefs.journalNudge}
                disabled={updateNotificationPrefs.isPending}
                onValueChange={(value) => {
                  void handleNotificationToggle("journalNudge", value);
                }}
              />

              {prefs.journalNudge ? (
                <>
                  <Text style={styles.cardLabel}>
                    {appCopy.notifications.nudgeTimeLabel}
                  </Text>
                  <View style={styles.chipRow}>
                    {JOURNAL_NUDGE_TIMES.map((time) => {
                      const selected = prefs.journalNudgeTime === time;

                      return (
                        <Pressable
                          key={time}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                          onPress={() =>
                            updateNotificationPrefs.mutate({
                              journalNudgeTime: time,
                            })
                          }
                          style={[
                            styles.chip,
                            selected && styles.chipSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipLabel,
                              selected && styles.chipLabelSelected,
                            ]}
                          >
                            {timeLabel(time)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </View>
          </View>
        ) : null}

        {userId ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>
              {appCopy.settings.dataSection}
            </Text>

            <View style={styles.card}>
              <ModeOption
                label={appCopy.settings.modeCloud}
                body={appCopy.settings.modeCloudBody}
                selected={!isDeviceOnly}
                disabled={modeSwitching}
                onPress={() => chooseMode("cloud")}
              />

              <View style={styles.modeDivider} />

              <ModeOption
                label={appCopy.settings.modeDevice}
                body={appCopy.settings.modeDeviceBody}
                selected={isDeviceOnly}
                disabled={modeSwitching}
                onPress={() => chooseMode("device")}
              />

              <View style={styles.modeDivider} />

              <View style={styles.syncRow}>
                <Text style={styles.syncRowLabel}>
                  {appCopy.settings.storageLabel}
                </Text>
                <Text style={styles.syncRowValue}>
                  {overview.isPending
                    ? appCopy.settings.storageCalculating
                    : formatBytes(overview.databaseBytes)}
                </Text>
              </View>

              {storageError ? (
                <Text style={styles.error}>{storageError}</Text>
              ) : null}

              <Button
                title={
                  clearing
                    ? appCopy.settings.clearWorking
                    : appCopy.settings.clearLocalData
                }
                variant="secondary"
                disabled={
                  clearing || overview.phase === "syncing" || modeSwitching
                }
                onPress={() => {
                  setStorageError(null);
                  setClearConfirm(true);
                }}
                style={styles.cardAction}
              />
            </View>

            <View style={[styles.card, styles.cardStacked]}>
              <Text style={styles.cardValue}>
                {appCopy.settings.exportTitle}
              </Text>
              <Text style={styles.cardBody}>
                {appCopy.settings.exportBody}
              </Text>

              {exportState.error ? (
                <Text style={styles.error}>{exportState.error}</Text>
              ) : null}

              <Button
                title={appCopy.settings.exportData}
                variant="secondary"
                loading={exportState.isPending}
                disabled={exportState.isPending || modeSwitching}
                onPress={() => {
                  exportState.exportData().catch(() => {
                    // The hook keeps the message for the card.
                  });
                }}
                style={styles.cardAction}
              />
            </View>

            <View style={[styles.card, styles.cardStacked]}>
              <Text style={styles.cardValue}>
                {appCopy.settings.deleteAccountTitle}
              </Text>
              <Text style={styles.cardBody}>
                {appCopy.settings.deleteAccountBody}
              </Text>

              {deleteAccountState.error ? (
                <Text style={styles.error}>
                  {deleteAccountState.error}
                </Text>
              ) : null}

              <Button
                title={appCopy.settings.deleteAccountAction}
                variant="danger"
                loading={deletingAccount}
                disabled={deletingAccount}
                onPress={() => setDeleteAccountConfirm(true)}
                style={styles.cardAction}
              />
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {appCopy.settings.syncSection}
          </Text>

          <View style={styles.card}>
            <View style={styles.syncHeader}>
              <View style={styles.badge}>
                <Text style={styles.badgeLabel}>
                  {isDeviceOnly
                    ? appCopy.settings.modeDevice
                    : appCopy.settings.syncCloud}
                </Text>
              </View>
              <Text style={styles.status}>{statusLabel}</Text>
            </View>

            <Text style={styles.cardBody}>
              {isDeviceOnly
                ? appCopy.settings.syncBodyDevice
                : appCopy.settings.syncBody}
            </Text>

            {userId && !isDeviceOnly ? (
              <>
                <View style={styles.syncRow}>
                  <Text style={styles.syncRowLabel}>
                    {appCopy.settings.syncLastSynced}
                  </Text>
                  <Text style={styles.syncRowValue}>
                    {overview.lastSyncedAt
                      ? formatLastSynced(overview.lastSyncedAt)
                      : appCopy.settings.syncNever}
                  </Text>
                </View>

                <View style={styles.syncRow}>
                  <Text style={styles.syncRowLabel}>
                    {appCopy.settings.pendingLabel}
                  </Text>
                  <Text style={styles.syncRowValue}>{pendingLabel}</Text>
                </View>

                {overview.error ? (
                  <Text style={styles.error}>{overview.error}</Text>
                ) : null}

                <Button
                  title={appCopy.settings.syncNow}
                  variant="secondary"
                  loading={syncing || overview.phase === "syncing"}
                  disabled={syncing || overview.phase === "syncing"}
                  onPress={handleSync}
                  style={styles.cardAction}
                />
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            {appCopy.settings.aboutSection}
          </Text>

          <View style={styles.card}>
            <View style={styles.aboutRow}>
              <Text style={styles.cardBody}>
                {appCopy.settings.versionLabel}
              </Text>
              <Text style={styles.cardValue}>
                {Constants.expoConfig?.version ?? "1.0.0"}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={modeConfirm}
        title={appCopy.settings.swapModeTitle}
        body={appCopy.settings.swapModeBody}
        onClose={() => setModeConfirm(false)}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setModeConfirm(false),
          },
          {
            label: appCopy.settings.swapModeAction,
            variant: "primary",
            loading: modeSwitching,
            onPress: () => {
              void persistMode("device");
            },
          },
        ]}
      />

      <ConfirmDialog
        visible={clearConfirm}
        title={
          isDeviceOnly
            ? appCopy.settings.clearDeviceTitle
            : appCopy.settings.clearCloudTitle
        }
        body={
          isDeviceOnly
            ? appCopy.settings.clearDeviceBody
            : appCopy.settings.clearCloudBody
        }
        onClose={() => setClearConfirm(false)}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setClearConfirm(false),
          },
          {
            label: isDeviceOnly
              ? appCopy.settings.clearDeviceAction
              : appCopy.settings.clearAction,
            variant: isDeviceOnly ? "danger" : "primary",
            loading: clearing,
            onPress: () => {
              void handleClearLocalData();
            },
          },
        ]}
      />

      <ConfirmDialog
        visible={signOutStep === "choose"}
        title={appCopy.settings.signOutTitle}
        body={appCopy.settings.signOutBody}
        onClose={() => setSignOutStep(null)}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setSignOutStep(null),
          },
          {
            label: appCopy.settings.signOut,
            variant: "primary",
            loading: signingOut,
            onPress: () => {
              void finishSignOut();
            },
          },
          {
            label: appCopy.settings.signOutRemove,
            variant: "secondary",
            loading: signingOut,
            onPress: () => {
              void removeCopyAndSignOut();
            },
          },
        ]}
      />

      <ConfirmDialog
        visible={signOutStep === "discard"}
        title={appCopy.settings.signOutDiscardTitle}
        body={appCopy.settings.signOutDiscardBody}
        onClose={() => setSignOutStep("choose")}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setSignOutStep("choose"),
          },
          {
            label: appCopy.settings.signOutDiscardAction,
            variant: "danger",
            loading: signingOut,
            onPress: () => {
              void deleteAndSignOut();
            },
          },
        ]}
      />

      <ConfirmDialog
        visible={signOutStep === "deviceDelete"}
        title={appCopy.settings.clearDeviceTitle}
        body={appCopy.settings.clearDeviceBody}
        onClose={() => setSignOutStep("choose")}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setSignOutStep("choose"),
          },
          {
            label: appCopy.settings.signOutRemove,
            variant: "danger",
            loading: signingOut,
            onPress: () => {
              void deleteAndSignOut();
            },
          },
        ]}
      />

      <ConfirmDialog
        visible={deleteAccountConfirm}
        title={appCopy.settings.deleteAccountConfirmTitle}
        body={appCopy.settings.deleteAccountConfirmBody}
        onClose={() => setDeleteAccountConfirm(false)}
        actions={[
          {
            label: appCopy.common.cancel,
            onPress: () => setDeleteAccountConfirm(false),
          },
          {
            label: appCopy.settings.deleteAccountConfirmAction,
            variant: "danger",
            loading: deletingAccount,
            onPress: () => {
              void handleDeleteAccount();
            },
          },
        ]}
      />

      <CalendarPicker
        visible={googlePickerOpen}
        calendars={(googleCalendars.data ?? []).map((calendar) => ({
          id: calendar.id,
          title: calendar.summary,
          subtitle: calendar.primary ? "Primary" : null,
          color: calendar.color,
          selected: calendar.selected,
        }))}
        onToggle={(id, selected) =>
          toggleGoogleCalendar.mutate({ id, selected })
        }
        onClose={() => setGooglePickerOpen(false)}
        labels={{
          title: appCopy.calendar.calendarsTitle,
          hint: appCopy.settings.googleCalendarsHint,
          done: appCopy.calendar.doneAction,
          empty: appCopy.settings.googleCalendarsEmpty,
        }}
      />

      {signOutError ? (
        <ConfirmDialog
          visible
          title={appCopy.settings.errorTitle}
          body={signOutError}
          onClose={() => setSignOutError(null)}
          actions={[
            {
              label: appCopy.common.cancel,
              onPress: () => setSignOutError(null),
            },
          ]}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[10],
    gap: spacing[6],
  },
  section: {
    gap: spacing[2],
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textTertiary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing[5],
    gap: spacing[2],
  },
  cardLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  cardValue: {
    ...typography.title,
    color: colors.textPrimary,
  },
  cardBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  cardAction: {
    marginTop: spacing[3],
  },
  cardStacked: {
    marginTop: spacing[3],
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[2],
  },
  chip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
  },
  chipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  chipLabelSelected: {
    ...typography.captionMedium,
    color: colors.primary,
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing[4],
  },
  statTile: {
    flex: 1,
    gap: 2,
  },
  statValue: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    marginBottom: spacing[2],
  },
  profileRowPressed: {
    opacity: 0.7,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileDisplayName: {
    ...typography.title,
    color: colors.textPrimary,
  },
  profileUsername: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  guestSummary: {
    ...typography.bodySmallMedium,
    color: colors.textPrimary,
  },
  modeOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[4],
    paddingVertical: spacing[2],
  },
  modeOptionPressed: {
    opacity: 0.7,
  },
  modeText: {
    flex: 1,
    gap: 2,
  },
  modeLabel: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  modeDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing[1],
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.primarySoft,
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: 3,
  },
  badgeLabel: {
    ...typography.captionMedium,
    color: colors.primary,
  },
  syncHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  status: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  syncRowLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  syncRowValue: {
    ...typography.bodySmallMedium,
    color: colors.textPrimary,
  },
  aboutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  error: {
    ...typography.bodySmallMedium,
    color: colors.danger,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing[3],
  },
  identityName: {
    ...typography.bodySmall,
    color: colors.textPrimary,
  },
  identityConnected: {
    ...typography.bodySmallMedium,
    color: colors.success,
  },
  identityAction: {
    ...typography.bodySmallMedium,
    color: colors.primary,
  },
});
