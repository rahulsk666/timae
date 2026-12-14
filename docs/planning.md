# Timae — Complete Final Plan

A personal companion app: local-first and cloud-synced, with todos, a journal, and a two-way calendar. Sign-in is required — there is no guest workspace. The website/admin is a separate future client of the same database.

## 1. Locked decisions

| Area | Decision |
|---|---|
| Users | Personal, single-user; no social graph |
| Multi-sign-in | Several providers for one account; same email connects to the same account |
| Data modes | **Cloud** (default: local-first sync) or **This device only** (sync off); sign-in required in both |
| Guest login | Removed; no anonymous workspace. Legacy guest rows on upgraded devices merge into the signed-in account |
| Local data | **Clear local data** in Settings (`VACUUM`); sign-out can remove the local copy |
| Cloud-only | Deferred until storage proves to be a problem (see M6) |
| Todos | One-off items with a date |
| Journal | Multiple timestamped entries per day; synced by default once signed in |
| Imported events | Readable, and editable back into the source where possible |
| Reminders | Included |
| Merge policy | Merge is the default when local and cloud both have data |
| Profile | Lives inside the Settings tab |
| Admin | Metadata only, with audited break-glass access |
| Website | Separate from Expo; only DB/schema/migration work now |

## 2. Current state

- Expo SDK 58, React Native 0.88, React 19.3, Expo Router, strict TypeScript.
- Supabase client wired; auth module with email/password and Google; Zustand auth store.
- React Query provider, SQLite client with migrations, and the signed-in tabs shell are in place.
- `supabase/` has 10 forward-only migrations, RLS, seed data, and generated types; local stack verified with REST/SQL.
- Sync engine pushes queued mutations then pulls with a server-stamped `(synced_at, id)` cursor; startup waits up to 5s before opening.
- Sign-in is required; guest entry has been removed. Legacy guest rows on upgraded devices still merge into the signed-in account (merge prompt or Settings recovery).
- Identity linking, Settings sync health, per-account data modes (Cloud / This device only), local database size, clear-local-data, and the sign-out local-copy option are implemented. The `app_releases` update gate is implemented.
- Calendar shows a month grid with a per-day agenda. Device calendar import (expo-calendar) is cached locally in a rolling window and never uploaded; the permission onboarding and calendar picker are in the Calendar tab. Timae events support create/edit/delete, local reminders (expo-notifications), and one-way export to the device calendar.
- Google Calendar OAuth (PKCE, offline access, refresh token in SecureStore), calendar selection, incremental import with per-calendar `syncToken`, and export with etag-based stale-write detection are implemented. Links travel on the synced event row.
- Apple provider is configured but disabled until credentials exist.
- `.env` and `.env.local` exist and are ignored; `.env.example` is tracked.
- `.easignore` exists alongside `.gitignore`.
- `AGENTS.md` points at the Expo v58 docs.

## 3. Architecture

```text
UI → page → hook → React Query → repository
                                    ├─ local (expo-sqlite)   ← source of truth
                                    └─ remote (Supabase)    ← sync target

write: local write → sync_queue → (online) push → Supabase
read:  local query immediately, remote refresh in background
merge: last-write-wins on updated_at, newer tombstones win
```

- Feature modules under `src/modules/<feature>/` with schema, api, repository, hooks, components, pages, constants.
- Repository interfaces never leak SQLite types; the future web client can use IndexedDB or be online-first.
- Shared infrastructure: `src/db/`, `src/sync/`, `src/providers/`.
- Cloud mode keeps SQLite as the working copy and Supabase as the sync target; This device only mode uses the same local stack with sync off.
- Soft deletes via `deleted_at`.
- No UI component talks to SQLite or Supabase directly.
- Service-role key never ships in the app.

## 4. Data model

**Synced tables**

- `profiles` — id → `auth.users`, username (citext, unique), display name, avatar URL, bio, timezone, timestamps.
- `user_roles` — user, role, granted by, granted at.
- `todos` — title, notes, due date, completed at, priority, position, timestamps, deleted at.
- `journal_entries` — occurred at, content, mood, tags, timestamps, deleted at.
- `events` — title, description, location, start/end, all-day, timezone, status, reminder minutes, timestamps, deleted at.
- `event_links` — event, provider, external event/calendar id, etag (Google, synced).
- `notification_tokens` — user, platform, token, last seen.
- `admin_audit_log` — actor, action, target, reason, metadata, timestamp (append-only).
- `app_releases` — per-platform version policy (see §8).

**Local only**

`sync_queue`, `sync_state`, `app_settings`, `external_events_cache`, `calendar_connections`, `device_event_links`, `scheduled_reminders`.

**Functions / infrastructure**

- `has_role(uid, role)` security definer.
- `admin_read_journal(target, reason)` break-glass: checks admin + `aal2` + reason, writes audit row, then returns data.
- `set_updated_at()` and `handle_new_user()` triggers.
- Profile stats function.
- `avatars` storage bucket with per-user policies.
- RLS on every table; partial indexes on `deleted_at is null`.

## 5. Routes

```text
src/app/
  _layout.tsx                    # fonts, DB init, auth init, QueryClient, splash
  (app)/
    _layout.tsx                  # redirects to /sign-in when signed out
    (tabs)/
      _layout.tsx
      index.tsx                  # Today (todos)
      journal.tsx
      calendar.tsx
      settings.tsx
    todo/[id].tsx
    journal/[id].tsx
    event/[id].tsx
    settings/profile.tsx
    settings/accounts.tsx
    settings/calendars.tsx
    settings/sync.tsx
  (auth)/
    _layout.tsx
    sign-in.tsx                  # choose Apple / Google / email
    email.tsx                    # email log in / register
```

**Launch and auth gate**

- Native splash (cream `#F3EFE7`, logo lockup) hands off to an identical in-app splash while fonts, SQLite, and the restored session load.
- The root `Stack` protects `(app)` with the stored session, redirecting to `(auth)` when signed out. `(auth)` stays available for sign-in and re-authentication from Settings.
- First launch: welcome screen with Continue with Apple (iOS), Google, or email. Signing in is required before the app opens; there is no guest workspace.
- Sessions are restored from AsyncStorage, so the next launch opens the app directly.
- Sign-in: enters the app, and (for legacy devices) merges any remaining guest rows into the account.
- Sign-out: returns to the welcome screen. In Cloud mode it can also remove this account's local copy from the device.

## 6. Sync behavior

**Data modes** (per account, Settings → Data)

| Mode | Source of truth | Local copy | Sync | Sign-in | Works offline | Multi-device |
|---|---|---|---|---|---|---|
| **Cloud** (default) | Supabase + SQLite (local-first) | Yes | Push/pull | Required | Yes | Yes |
| **This device only** | SQLite | Yes | Off | Required | Yes | No |

- The mode is stored per account (`data_mode:{userId}`), so switching accounts does not leak settings.
- Sign-in is required in both modes. Every row carries `cloud_user_id`, so device-only data can be merged into the cloud later.
- **This device only → Cloud:** push the local queue, then pull; nothing is lost.
- **Cloud → This device only:** warn if the last sync did not finish, then keep the local rows and stop syncing.
- True cloud-only (no persistent local dataset) is deferred; see M6.

**Startup**

- Cloud: keep the splash until a paginated pull of changes since each table's cursor completes, then open. Cap at ~5s or network failure, then open on local data with a "Not synced yet" banner and retry in background.
- This device only: open immediately from SQLite; no network calls.

**Sign-in**

1. Legacy guest rows exist and the account is empty → "Back up your local data?" → upload → pull → open.
2. Account already has data → "This account already has data" with counts → **Merge (default)**, Use cloud only, or Cancel.
3. Merge: upsert by UUID, preserve local IDs, per-ID last-write-wins, newer tombstone wins, write server timestamps back, idempotent and resumable.
4. Offline → signed in, "Sync pending", keep working locally.

**Legacy guest rows**

- New guest workspaces are impossible; `guest_mode` is no longer set.
- Devices upgrading from a guest build can still merge their old rows once (merge prompt or Settings recovery). Until merged they are not uploaded; after merging they become account rows and are covered by the storage controls below.

**Ownership**

- Local rows carry `cloud_user_id`; `null` now means a legacy guest row only.
- Account rows stay hidden after sign-out until that account returns.
- Signing in as a different account prompts merge or clear.

**Status**

Settings → Data shows the data mode, local database size, and **Clear local data**. Settings → Sync shows connection state, last synced, pending queue, and **Sync now** (Cloud mode only).

**Local storage maintenance**

**Clear local data** (`src/sync/purge.ts` + `src/db/maintenance.ts`):

1. Refuse while a sync is running. In Cloud mode, run `syncNow` first and continue only if it succeeds and no queued writes remain, so "after sync" is guaranteed. Device-only mode has no cloud copy, so it clears directly.
2. Delete the account's rows from `todos`, `journal_entries`, and `events`, plus its queue rows.
3. Reset the account's pull cursors and `last_synced_at`, so the next Cloud sync performs a full pull instead of skipping rows.
4. Keep the session, `app_settings` (including the data mode), other accounts' hidden rows, and legacy guest rows.
5. Run `PRAGMA wal_checkpoint(TRUNCATE)` then `VACUUM`, so the database file actually shrinks.
6. Invalidate React Query caches; screens show an empty state with a "Sync now" action.

| Mode | Clear behavior | Confirmation |
|---|---|---|
| Cloud | Data stays in Supabase and re-downloads on the next sync | "Your data stays in the cloud. It downloads again the next time you sync." |
| This device only | Permanent delete — there is no cloud copy | Strong confirm: "This cannot be undone." Offer export first. |

Sign-out also offers **Remove local copy from this device** (recommended in Cloud mode). If unsynced changes exist, sync first; if that fails, ask before discarding. Device-only sign-out requires the same strong confirmation as clearing.

## 7. Calendar and reminders

**Device import**

- `expo-calendar` with permission strings via the config plugin.
- First-run onboarding asks to connect calendars with an explainer; denial is non-blocking and re-requestable from Settings.
- Choose which device calendars to show.
- Import a rolling window (±3 months) into the local `device_events` cache.
- Month grid + agenda using `date-fns` and theme tokens; source filters; read-only detection for holidays, birthdays, subscribed and shared calendars.

**Events in Timae**

- `events` table; create/edit/delete from calendar or from a todo ("schedule this").
- Optional export to the device calendar, tracked by local links.
- Local reminders via `expo-notifications`, scheduled IDs stored locally, rescheduled on edit, cancelled on delete.
- Imported events keep their source reminders; no duplicates.

**Google Calendar after sign-in**

- OAuth with calendar scope; refresh token in `expo-secure-store`, never in Supabase.
- Select Google calendars; import + export first, then incremental two-way with `syncToken`/`etag`.
- Synced `event_links` prevent duplicates across devices. Implemented as Google columns on the synced `events` row (`google_event_id`, `google_calendar_id`, `google_etag`, `google_updated_at`), since a Timae event has one Google mirror.
- Stale-write detection: re-import and notify if the source changed.
- Recurring events: single-occurrence edit only. No invites or attendee changes.
- Web push later via `notification_tokens` + server dispatch.

## 8. App update gate

`app_releases` (one row per platform: ios, android, web) with:
`latest_version`, `latest_build`, `min_supported_version`, `min_supported_build`, `store_url`, update/force messages, `is_active`, timestamps.

- RLS: `select` for `anon` and `authenticated` where `is_active`; no client writes.
- `useAppUpdateCheck()` caches the policy locally:
  - current < minimum → non-dismissible force-update modal;
  - current < latest → dismissible prompt, once per version;
  - offline / no cache → open normally, never lock out;
  - timeout ~3s, never blocks splash indefinitely;
  - skipped in `__DEV__` and Expo Go.
- OTA updates (`expo-updates`) are separate and not in this plan.

## 9. Auth and accounts

- Email/password + Google + Apple.
- **Sign-in is required.** Guest login is removed; there is no anonymous workspace, and device-only mode still signs in so rows stay attributable to an account.
- Legacy guest rows on upgraded devices merge into the signed-in account; they are never uploaded without one.
- Identity linking by **verified** email only; `linkIdentity` fallback in Settings → Accounts.
- Apple "Hide My Email" breaks email matching → manual linking. Capture Apple name/email on first sign-in.
- Test matrix: email → Google, Google → Apple, Apple → email; map "identity exists" errors to calm copy.
- Supabase session in AsyncStorage; Google refresh token in SecureStore.
- Admin sessions require MFA (`aal2`).

## 10. Milestones

### M1 — Local-first core

> Implemented: SQLite schema/migrations, repositories, hooks, tabs, splash, sign-in gate, sync queue, and repo hygiene. `tsc`, `expo lint`, the iOS production bundle, and the schema SQL pass. Guest mode was later retired (see M2). A device pass (offline CRUD, restart persistence, signed-out launch) is still to be run.

- [x] Install `expo-sqlite` and `date-fns`.
- [x] SQLite client (WAL, foreign keys) and versioned migration runner.
- [x] Local tables: todos, journal entries, events, sync queue, sync state, app settings.
- [x] Domain types + Zod schemas.
- [x] Repository interfaces + local implementations.
- [x] QueryClient provider; feature hooks with optimistic todo updates.
- [x] Tabs shell: Today, Journal, Calendar, Settings.
- [x] Branded splash; welcome screen to choose Apple / Google / email before entering the app.
- [x] Session restore opens the app directly; sign-out always returns to the welcome screen.
- [x] Sync-queue skeleton (enqueue on mutation, no network).
- [x] Fix `AGENTS.md` to v58 docs.
- [ ] **Acceptance:** full offline CRUD, survives restart, sign-in required (no guest entry).

### M2 — Cloud + multiple sign-in

- [x] Supabase migrations foundation (§11).
- [x] Google provider; identity linking (`linkIdentity` fallback in Settings); legacy guest → account merge prompt.
- [x] Startup sync gate, merge prompt, ownership, sync status.
- [x] `app_releases` + update gate.
- [x] Guest login removed; legacy guest rows remain mergeable only.
- [ ] Apple provider (blocked until Apple credentials are configured).
- [ ] **Acceptance:** two devices sync; sign-out hides account data; legacy guest merge is safe and retryable. *(Needs two devices; not verified yet.)*

Notes:
- Automatic identity linking by verified email is on; `enable_manual_linking = true`
  only gates the Settings "Connect" action (it does not disable automatic linking
  in current GoTrue).
- OAuth callbacks allow `timae://auth/callback`. Expo Go uses an `exp://` URL,
  so Google sign-in needs a dev build (or a temporary allow-list entry) to test
  on a device.

### M3 — Todos

- [ ] One-off todos with due date; Today = due today + overdue.
- [ ] Composer, toggle, edit, soft delete, optimistic updates.
- **Acceptance:** offline CRUD, syncs when online.

### M4 — Journal

- [ ] Multiple timestamped entries, plain text.
- [ ] ~1s debounced autosave; save states; save on blur and background.
- [ ] Day timeline, mood, tags.
- **Acceptance:** two entries survive an app kill in order.

### M5 — Calendar

- [x] 5a device import (permissions, onboarding, rolling cache, month grid).
- [x] 5b Timae events (CRUD, device export, reminders).
- [x] 5c-1 Google OAuth (PKCE, calendar scopes, refresh token in SecureStore) and calendar list/selection.
- [x] 5c-2 Google Calendar import with `syncToken`.
- [x] 5c-3 Google Calendar export, event links, stale writes.

### M6 — Settings, profile, stats

- [ ] Profile: avatar upload, display name, username, bio.
- [ ] Stats: streak, todos completed, journal entries, active days.
- [ ] Accounts: linked providers, add/remove, sign out.
- [ ] Calendars: device sources, Google connection, toggles.
- [x] Data location: **Cloud** (default) / **This device only**, per account; switching modes pushes or warns before changing.
- [x] Sync health and retry; local database size.
- [x] Clear local data: Cloud (sync first, empty queue, cursor reset, `VACUUM`) and device-only (permanent delete with strong confirm).
- [x] Sign-out option to remove the local copy.
- [ ] Data: export, reset local, delete account (Edge Function, service role server-side).
- [ ] Optional later: true cloud-only (remote repositories, no persistent local dataset) if clearing the local copy is not enough.

### M7+ — Companion polish

- [ ] Notification tuning, widgets (`expo-widgets`), insights, activity/time tracking, opt-in AI.

### Future — Website + admin (separate project)

- [ ] Web client with the same capabilities.
- [ ] Admin dashboard: accounts, roles, sync health, audit log, flags.
- [ ] MFA required; metadata-only content access; audited break-glass function; append-only audit log.

## 11. Supabase migrations

**Layout**

```text
supabase/
  config.toml
  migrations/
    20261213000000_init_helpers.sql
    20261213000001_profiles_and_roles.sql
    20261213000002_todos.sql
    20261213000003_journal_entries.sql
    20261213000004_events.sql
    20261213000005_notification_tokens.sql
    20261213000006_admin_audit_and_break_glass.sql
    20261213000007_app_releases.sql
    20261213000008_storage_avatars.sql
  seed.sql
  functions/delete-account/index.ts
```

**Conventions**

- Forward-only; never edit applied migrations.
- One concern per migration; RLS enabled in the same file as the table.
- `create or replace` functions with `search_path = ''`, schema-qualified names, explicit grants.
- `security_invoker` views; no `IF NOT EXISTS` on tables; no secrets.

**Workflow**

```bash
npx supabase init
npx supabase start
npx supabase migration new <name>
npx supabase db reset
npx supabase db lint --local
npx supabase gen types typescript --local > src/types/database.ts
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push --dry-run
npx supabase db push
```

**npm scripts:** `db:start`, `db:stop`, `db:reset`, `db:new`, `db:lint`, `db:diff`, `db:push`, `db:types`, `db:types:linked`. Pin the Supabase CLI as a devDependency.

**`config.toml`:** project id, DB major version, seed enabled, auth redirect URLs (`timae://`, localhost), Google/Apple providers via `env(...)`, private `avatars` bucket, `delete-account` function config.

**Safety/CI:** `db push --dry-run` before remote push; backup if data exists; `migration repair` instead of editing history; CI runs `db reset`, `db lint`, and fails if regenerated types differ from committed types.

## 12. Repo hygiene

**`.gitignore` (planned)**

```gitignore
node_modules/
.expo/
dist/
web-build/
expo-env.d.ts
.kotlin/
*.orig.*
*.jks
*.keystore
*.p8
*.p12
*.key
*.mobileprovision
.metro-health-check*
npm-debug.*
yarn-debug.*
yarn-error.*
*.log
.DS_Store
.env
.env.*
!.env.example
supabase/.branches/
supabase/.temp/
*.pem
google-services.json
GoogleService-Info.plist
*.tsbuildinfo
/ios
/android
coverage/
```

**`.easignore` (new)** — replaces `.gitignore` for EAS archives, so it must be a deliberate superset:

```gitignore
node_modules/
.git/
.vscode/
.claude/
.expo/
dist/
web-build/
expo-env.d.ts
/ios
/android
.env
.env.*
!.env.example
supabase/.temp/
supabase/.branches/
supabase/.env
*.log
.DS_Store
coverage/
```

Not excluded: `assets/`, `package-lock.json`, `app.json`, `eas.json`, config files, source, migrations.

**`supabase/.gitignore`:** add explicit `.env` and `.env.*` alongside `.branches` and `.temp`.

**Notes:** build-time config comes from EAS environment variables, not uploaded `.env` files. Only `EXPO_PUBLIC_*` values belong in the bundle; never the service-role key.

## 13. Dependencies

- **Already installed:** `@supabase/supabase-js`, `@tanstack/react-query`, `zustand`, `zod`, `@react-native-async-storage/async-storage`, `react-native-url-polyfill`, `expo-web-browser`, `expo-crypto`, `expo-sqlite`, `date-fns`, `expo-calendar`, `expo-notifications`, `expo-auth-session`, `expo-secure-store`, `expo-dev-client`.
- **Add per milestone:** `expo-apple-authentication`, `expo-image-picker`, `expo-image-manipulator`, `expo-application` (only if needed for version/build).
- **Dev:** pinned Supabase CLI; `jest-expo` + React Native Testing Library when tests start.

## 14. Quality rules

- Every phase compiles, lints, runs, and is manually verified before the next.
- Tests: repository mapping, date grouping, local migrations on fresh install and upgrade, sync retry, startup timeout fallback, clear-local-data guards.
- Final flows: sign in → offline CRUD → sync → clear local data → re-pull → second device → sign out (remove local copy) → sign back in; switch device-only ↔ cloud; legacy guest merge once.
- No raw infrastructure errors shown to users.
- No analytics of journal content.

## 15. Out of scope

- Friends, following, or a social graph.
- Rich-text journal.
- AI features in the MVP.
- Web app or admin UI now.
- Admin content access without break-glass audit.
- Editing recurring event series, sending invites, managing attendees.
- OTA update mechanics.

## 16. First step

M1: SQLite local-first core, signed-in shell, and the sync-queue skeleton. It is the only foundation that is expensive to retrofit. Guest login has since been removed; do not reintroduce an anonymous workspace. When ready, switch out of Plan mode and implement the remaining milestones in order.
