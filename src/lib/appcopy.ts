/**
 * All user-facing text for the app, in one place.
 *
 * Screens, components, and the auth module should read their strings
 * from here instead of hard-coding copy inline, so wording changes
 * (and future localization) only touch this file.
 */
export const appCopy = {
  brand: {
    name: "Timae",
    tagline:
      "Know where your hours went. Remember how you spent your days.",
  },

  auth: {
    loginTab: "Login",
    registerTab: "Register",

    welcomeTitle: "Your days, kept close.",
    welcomeSubtitle:
      "Sign in to get started. Your changes save on this device first.",

    continueWithApple: "Continue with Apple",
    continueWithGoogle: "Continue with Google",
    continueWithEmail: "Continue with email",

    emailTitle: "Continue with email",
    emailSubtitle: "Use your email and a password.",

    welcomeBackTitle: "Welcome back",
    createAccountTitle: "Create your account",
    loginSubtitle: "Log in to continue tracking your time.",
    registerSubtitle: "Start tracking where your hours go.",

    emailLabel: "Email",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter your password",
    confirmPasswordLabel: "Confirm password",
    confirmPasswordPlaceholder: "Re-enter your password",

    loginSubmit: "Log in",
    registerSubmit: "Create account",

    newToTimaePrompt: "New to Timae? ",
    createAccountLink: "Create an account",
    alreadyHaveAccountPrompt: "Already have an account? ",
    loginLink: "Log in",

    checkEmailNotice:
      "Account created. Check your email to confirm your account, then log in.",
    close: "Close",
    back: "Back",
    continue: "Continue",
  },

  tabs: {
    today: "Today",
    journal: "Journal",
    calendar: "Calendar",
    settings: "Settings",
  },

  today: {
    title: "Today",
    subtitle: "One step at a time.",
    addPlaceholder: "Add a todo for today",
    addAction: "Add",
    overdueLabel: "Overdue",
    emptyTitle: "Nothing due today",
    emptyHint: "Add a todo above and it will stay on this device.",
    completeAccessibilityLabel: "Mark todo complete",
    deleteAccessibilityLabel: "Delete todo",
    loading: "Loading your day…",
    addError: "Could not add that todo. Try again.",
    toggleError: "Could not update that todo. Try again.",
    deleteError: "Could not delete that todo. Try again.",
  },

  journal: {
    title: "Journal",
    subtitle: "A few lines about the day.",
    placeholder: "What's on your mind?",
    addAction: "Save entry",
    emptyTitle: "No entries yet",
    emptyHint: "Entries are timestamped and saved on this device.",
    deleteAccessibilityLabel: "Delete entry",
    loading: "Loading entries…",
    addError: "Could not save that entry. Try again.",
    deleteError: "Could not delete that entry. Try again.",
  },

  calendar: {
    title: "Calendar",
    subtitle: "Plan the days ahead.",
    composerTitle: "New event",
    eventTitleLabel: "Title",
    eventTitlePlaceholder: "Coffee with Sam",
    dateLabel: "Date",
    datePlaceholder: "YYYY-MM-DD",
    timeLabel: "Time",
    timePlaceholder: "HH:MM",
    addAction: "Add event",
    upcomingLabel: "Upcoming",
    emptyTitle: "No upcoming events",
    emptyHint: "Events you add here are stored on this device.",
    deleteAccessibilityLabel: "Delete event",
    loading: "Loading events…",
    titleError: "Give the event a title",
    dateError: "Use the format YYYY-MM-DD",
    timeError: "Use 24-hour time, like 09:30",
    addError: "Could not add that event. Try again.",
    deleteError: "Could not delete that event. Try again.",
    prevMonth: "Previous month",
    nextMonth: "Next month",
    todayAction: "Today",
    dayAgendaLabel: "On this day",
    dayEmptyTitle: "No events",
    dayEmpty: "Nothing scheduled. Add an event below.",
    deviceBadge: "Device",
    timaeBadge: "Timae",
    googleBadge: "Google",
    deviceIntroTitle: "See your device calendar here",
    deviceIntroBody:
      "Timae can show events from your phone's calendars next to the ones you create. They stay on this device.",
    allowAccessAction: "Allow calendar access",
    notNowAction: "Not now",
    deniedTitle: "Calendar access is off",
    deniedBody:
      "Turn on calendar access in Settings to see your device events.",
    openSettingsAction: "Open settings",
    tryAgainAction: "Try again",
    unavailableHint:
      "Device calendars aren't available in this build. Use a development build to import them.",
    chooseCalendarsAction: "Choose calendars",
    calendarsSummary: (count: number) =>
      count === 1 ? "1 device calendar" : `${count} device calendars`,
    noDeviceCalendars: "No calendars found on this device.",
    calendarsTitle: "Calendars",
    calendarsHint: "Choose which device calendars appear in Timae.",
    doneAction: "Done",
    permissionError: "Could not access the calendar. Try again.",
    newEventAction: "New event",
    editEventTitle: "Edit event",
    cancelAction: "Cancel",
    saveAction: "Save event",
    deleteAction: "Delete event",
    durationLabel: "Duration",
    locationLabel: "Location",
    locationPlaceholder: "Café on 5th",
    notesLabel: "Notes",
    notesPlaceholder: "Anything to remember",
    reminderLabel: "Reminder",
    reminderBadge: (minutes: number) =>
      minutes < 60
        ? `${minutes} min before`
        : minutes === 60
          ? "1 hour before"
          : `${minutes / 60} hours before`,
    deviceExportTitle: "Device calendar",
    deviceExportHint: "Keep a copy in your phone's calendar.",
    deviceExportLinked: "This event is mirrored in your device calendar.",
    deviceExportAction: "Add to device calendar",
    deviceRemoveAction: "Remove from device calendar",
    deviceExportUnavailable:
      "Device calendar access is off. Enable it in Settings.",
    deviceExportError: "Could not update the device calendar.",
    updateError: "Could not save that event. Try again.",
    googleExportTitle: "Google Calendar",
    googleExportHint: "Keep a copy in Google Calendar.",
    googleExportLinked: "This event is mirrored in Google Calendar.",
    googleExportAction: "Add to Google Calendar",
    googleUpdateAction: "Update Google Calendar",
    googleRemoveAction: "Remove from Google Calendar",
    googleExportUnavailable: "Connect Google Calendar in Settings first.",
    googleConflict:
      "This event changed in Google Calendar since you last synced it.",
    googleOverwriteAction: "Overwrite Google event",
    googleExportError: "Could not update Google Calendar. Try again.",
  },

  settings: {
    title: "Settings",
    subtitle: "Your space, your rules.",
    accountSection: "Account",
    signInRequired: "Sign in required",
    signInRequiredBody: "Sign in to open Timae on this device.",
    signIn: "Sign in or create account",
    signedInAs: "Signed in as",
    noEmail: "No email on this account",
    signOut: "Sign out",
    signOutTitle: "Sign out of Timae?",
    signOutBody:
      "Your data stays on this device unless you remove the local copy.",
    signOutRemove: "Sign out and remove local copy",
    signOutDiscardTitle: "Changes not uploaded",
    signOutDiscardBody:
      "Timae could not sync your latest changes. Signing out and removing the local copy discards them.",
    signOutDiscardAction: "Discard and sign out",
    errorTitle: "Something went wrong",
    dataSection: "Data",
    modeCloud: "Cloud",
    modeCloudBody:
      "Saved on this device first, then synced to your account. Use it on every device.",
    modeDevice: "This device only",
    modeDeviceBody:
      "Saved on this device only. Nothing is uploaded, and other devices will not see it.",
    modeSelectedAccessibilityLabel: "Selected",
    swapModeTitle: "Use this device only?",
    swapModeBody:
      "Sync turns off for this account. Anything waiting to upload stays here until you switch back to Cloud.",
    swapModeAction: "Use this device only",
    exportTitle: "Export my data",
    exportBody:
      "Save a JSON copy of your todos, journal entries and events to share or back up.",
    exportData: "Export",
    exportWorking: "Preparing…",
    exportDialogTitle: "Export Timae data",
    exportFailed: "Could not prepare the export. Try again.",
    exportUnavailable: "Sharing is not available on this device.",
    deleteAccountTitle: "Delete account",
    deleteAccountBody:
      "Permanently delete your Timae account and everything in it.",
    deleteAccountAction: "Delete account",
    deleteAccountConfirmTitle: "Delete your account?",
    deleteAccountConfirmBody:
      "Your account, todos, journal entries, events and profile photo are removed from Timae cloud on every device. This cannot be undone.",
    deleteAccountConfirmAction: "Delete permanently",
    deleteAccountFailed: "Could not delete your account. Try again.",
    storageLabel: "Storage used",
    storageCalculating: "Calculating…",
    clearLocalData: "Clear local data",
    clearCloudTitle: "Clear local data?",
    clearCloudBody:
      "Your data stays in the cloud. It downloads again the next time you sync.",
    clearDeviceTitle: "Delete local data?",
    clearDeviceBody:
      "This cannot be undone. There is no cloud copy of this account's data.",
    clearAction: "Clear",
    clearDeviceAction: "Delete permanently",
    clearWorking: "Clearing…",
    syncSection: "Sync",
    syncCloud: "Cloud sync",
    syncLocalOnly: "Local only",
    syncBody:
      "Your changes are saved on this device first, then uploaded whenever you are online.",
    syncBodyDevice:
      "Sync is off for this account. Switch to Cloud to back up and use other devices.",
    pendingNone: "Everything is saved on this device",
    pendingSingular: "change waiting to sync",
    pendingPlural: "changes waiting to sync",
    pendingLabel: "Waiting to upload",
    syncNow: "Sync now",
    syncLastSynced: "Last synced",
    syncNever: "Not synced yet",
    syncStatusSynced: "Up to date",
    syncStatusSyncing: "Syncing…",
    syncStatusOffline: "Waiting for a connection",
    syncStatusPending: "Changes queued",
    syncStatusError: "Sync paused",
    syncStatusDeviceOnly: "On this device only",
    guestDataTitle: "Guest data on this device",
    guestDataBody:
      "These notes were made before you signed in. They stay on this device until you merge them into your account.",
    mergeGuestAction: "Merge guest data",
    calendarsSection: "Calendars",
    googleCalendar: "Google Calendar",
    googleNotConnected: "Not connected",
    googleConnected: "Connected",
    googleCalendarBody:
      "Import events from Google Calendar and keep them in sync with Timae.",
    googleConnect: "Connect",
    googleDisconnect: "Disconnect",
    googleManage: "Choose calendars",
    googleConnectError: "Could not connect Google Calendar. Try again.",
    googleDisconnectError: "Could not disconnect Google Calendar. Try again.",
    googleCalendarsError: "Could not load your Google calendars.",
    googleCalendarsHint: "Choose which Google calendars to bring into Timae.",
    googleCalendarsEmpty: "No Google calendars found.",
    aboutSection: "About",
    versionLabel: "Version",
  },

  syncErrors: {
    offline: "Could not reach Timae cloud. Your changes are queued on this device.",
    failed: "Sync could not finish. Your changes are still safe on this device.",
    timeout: "Sync is taking longer than usual. It will keep trying in the background.",
  },

  storageErrors: {
    syncRunning: "A sync is already running. Try again in a moment.",
    syncRequired:
      "Could not sync your latest changes. Check your connection and try again.",
    pendingMutations:
      "Some changes are still waiting to upload. Try again after a successful sync.",
    failed: "Could not clear local data. Try again.",
  },

  identities: {
    section: "Connected accounts",
    email: "Email and password",
    google: "Google",
    apple: "Apple",
    connected: "Connected",
    connect: "Connect",
    linkFailed: "Could not connect that account. Try again.",
    alreadyLinked:
      "That account is already connected to a different Timae account.",
  },

  notifications: {
    section: "Notifications",
    permissionLabel: "Permission",
    permissionGranted: "Allowed",
    permissionNotAsked: "Not asked yet",
    permissionDenied: "Blocked",
    permissionHint:
      "Timae only sends reminders you turn on here. Nothing leaves this device.",
    enable: "Enable notifications",
    openSettings: "Open Settings",
    test: "Send test notification",
    testTitle: "Timae",
    testBody: "Notifications are working.",
    testFailed: "Could not show a test notification.",
    eventsToggle: "Event reminders",
    eventsBody: "Remind me before events that have a reminder set.",
    todosToggle: "Todo reminders",
    todosBody: "A nudge at 9:00 on the day a todo is due.",
    journalToggle: "Daily journal nudge",
    journalBody: "A gentle once-a-day reminder to write.",
    nudgeTimeLabel: "Nudge time",
    journalNudgeTitle: "A moment to write?",
    journalNudgeBody: "Your journal is waiting for a few lines.",
    todoDueBody: "Due today.",
    eventSoonBody: "Starts soon.",
  },

  stats: {
    section: "Your progress",
    streak: "Day streak",
    todosCompleted: "Todos done",
    journalEntries: "Journal entries",
    activeDays: "Active days",
    unavailable: "Could not load your stats.",
  },

  profile: {
    fallbackName: "Your profile",
    avatarAccessibilityLabel: "Profile photo",
    title: "Profile",
    subtitle: "How you appear inside Timae.",
    editAction: "Edit profile",
    displayNameLabel: "Display name",
    displayNamePlaceholder: "Your name",
    usernameLabel: "Username",
    usernamePlaceholder: "your_name",
    usernameHint: "3-30 lowercase letters, numbers or underscores.",
    bioLabel: "Bio",
    bioPlaceholder: "A line about you (optional)",
    saveAction: "Save changes",
    noUsername: "No username yet",
    changePhoto: "Change photo",
    removePhoto: "Remove photo",
    removePhotoTitle: "Remove your photo?",
    removePhotoBody: "Your profile will show your initials instead.",
    removePhotoAction: "Remove",
    photoFailed: "Could not use that photo. Try another one.",
    avatarFailed: "Could not upload your photo. Try again.",
    signedOut: "Sign in to edit your profile.",
    saveFailed: "Could not save your profile. Try again.",
    usernameTaken: "That username is taken. Try another.",
    offline: "Could not reach Timae cloud. Your profile was not changed.",
    displayNameRequired: "Add a display name.",
    displayNameTooLong: "Keep the display name under 80 characters.",
    usernameInvalid: "Use 3-30 lowercase letters, numbers or underscores.",
    bioTooLong: "Keep the bio under 500 characters.",
  },

  merge: {
    emptyTitle: "Back up this device?",
    emptyBody:
      "This account is empty. Merge what you wrote as a guest so nothing is lost.",
    existingTitle: "This account already has data",
    existingBody:
      "Merge this device's guest data into the account, or keep only what is already here.",
    offlineTitle: "You're signed in",
    offlineBody:
      "Timae could not reach the cloud to compare data. Merge this device's guest data now and it will upload when you are back online.",
    localLabel: "On this device",
    cloudLabel: "In this account",
    todos: "todos",
    journal: "journal",
    events: "events",
    merge: "Merge into this account",
    mergeOffline: "Merge when online",
    backUp: "Back up this device",
    cloudOnly: "Use account data only",
    notNow: "Not now",
    cancel: "Cancel",
  },

  updates: {
    availableTitle: "An update is ready",
    requiredTitle: "Update Timae to continue",
    availableBody:
      "A newer version of Timae is available. Updating keeps sync and reminders working smoothly.",
    requiredBody:
      "This version of Timae is no longer supported. Update to keep your data in sync.",
    updateAction: "Update now",
    laterAction: "Not now",
  },

  common: {
    back: "Back",
    cancel: "Cancel",
  },

  fields: {
    showPassword: "Show",
    hidePassword: "Hide",
    showPasswordAccessibilityLabel: "Show password",
    hidePasswordAccessibilityLabel: "Hide password",
  },

  validation: {
    emailRequired: "Email is required",
    emailInvalid: "Please enter a valid email",
    passwordTooShort: (minLength: number) =>
      `Password must be at least ${minLength} characters`,
    confirmPasswordRequired: "Please confirm your password",
    passwordsDoNotMatch: "Passwords do not match",
  },

  authErrors: {
    invalidCredentials: "Invalid email or password. Please try again.",
    accountAlreadyExists:
      "An account with this email already exists. Try logging in instead.",
    emailNotConfirmed: "Please confirm your email before logging in.",
    providerUnavailable:
      "That sign-in method isn't set up yet. Use email or try again later.",
    oauthStartFailed: "Could not start that sign-in. Try again.",
    oauthIncomplete: "That sign-in did not finish. Try again.",
    serverUnreachable:
      "Could not reach the server. Check your connection and try again.",
    fallback: "Something went wrong. Please try again.",
  },

  configErrors: {
    missingSupabaseUrl:
      "Missing EXPO_PUBLIC_SUPABASE_URL environment variable.",
    missingSupabaseKey:
      "Missing EXPO_PUBLIC_SUPABASE_KEY environment variable.",
  },

  startupErrors: {
    localDatabase:
      "Timae could not open its local storage. Restart the app and try again.",
  },
} as const;

export type AppCopy = typeof appCopy;
