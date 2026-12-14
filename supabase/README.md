# Supabase

## Local development

The CLI is pinned as a dev dependency, so `npm run db:*` always uses the
same version:

```bash
npm run db:start   # start the local stack
npm run db:reset   # reapply migrations + seed.sql
npm run db:lint    # plpgsql / schema lint
npm run db:types   # regenerate src/types/database.ts
npm run db:new -- add_feature   # create the next migration
```

Local endpoints: API `http://127.0.0.1:54321`, database
`postgresql://postgres:postgres@127.0.0.1:54322/postgres`, Studio
`:54323`, Mailpit `:54324`.

## Conventions

Migrations are forward-only. Every file creates one concern and enables
RLS in the same file as its table. Grants are explicit; clients never
receive `delete` on content tables (the app writes tombstones instead).
`updated_at` is client-authored so last-write-wins can compare devices,
while `synced_at` is server-stamped and is the only sync cursor.

The Google provider reads its credentials from `supabase/.env`
(`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `..._SECRET`). Add
`http://127.0.0.1:54321/auth/v1/callback` to the Google OAuth client's
authorized redirect URIs. Apple stays disabled until its credentials are
configured.

`enable_manual_linking` is on so Settings can attach a second provider
with `linkIdentity`; automatic linking by verified email stays enabled.
The redirect allow-list contains `timae://auth/callback` — Expo Go uses
an `exp://` callback instead, so Google sign-in must be tested in a dev
build (or with a temporary allow-list entry).

See `docs/planning.md` §11 for the full design.
