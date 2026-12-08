# Architecture

## Overview

**Timae** is a React Native app built with **Expo** (SDK 58) and **Expo Router**. It uses **Supabase** for authentication/backend services, **Zustand** for client state, and **TanStack React Query** for async server-state management (installed, available for data-fetching features).

## Tech Stack

- **Runtime/UI:** React Native 0.88, React 19, Expo 58
- **Routing:** Expo Router (file-based routing in `src/app`)
- **Backend/Auth:** Supabase (`@supabase/supabase-js`)
- **Client state:** Zustand
- **Server state:** TanStack React Query
- **Validation:** Zod
- **Language:** TypeScript (strict mode)

## Project Structure

```text
.
├── assets/                  # Static assets (fonts, images, etc.)
├── src/
│   ├── app/                 # Expo Router routes (screens/layouts)
│   │   ├── _layout.tsx      # Root layout: font loading, auth gate
│   │   ├── (auth)/          # Unauthenticated route group
│   │   └── (app)/           # Authenticated route group
│   ├── components/          # Shared/reusable UI components
│   ├── lib/                 # App-wide infrastructure/helpers
│   │   ├── setup-font.ts    # Font loading setup
│   │   └── supabase/        # Supabase client setup
│   │       ├── client.ts    # Configured Supabase client
│   │       └── index.ts     # Public export
│   ├── modules/             # Feature modules (domain-oriented)
│   │   └── auth/            # Auth feature module
│   ├── theme/               # Theme tokens (colors, typography, etc.)
│   └── types/               # Shared/global TypeScript types
├── app.json
├── package.json
└── tsconfig.json
```

## Module Architecture

Code is organized by **feature module** under `src/modules/<feature>/`. Each module owns its domain logic and exposes only what the rest of the app needs.

### Auth module layout

```text
src/modules/auth/
├── api/            # Low-level external calls (Supabase/API)
│   └── auth.api.ts
├── constants/      # Feature constants and query keys
│   ├── auth.constants.ts
│   └── auth.keys.ts
├── hooks/          # Feature hooks (UI-facing behavior)
│   └── auth.hook.ts
├── provider/       # Feature provider/context wiring
│   └── auth.provider.ts
├── repository/     # Repository contract + implementation
│   ├── auth.interface.ts
│   └── auth.repository.ts
├── schema/         # Validation schemas and domain types
│   ├── auth.schema.ts
│   └── auth.types.ts
└── store/          # Zustand store for feature client state
    └── auth.store.ts
```

## Layer Responsibilities

### 1) Schema / Types (`schema/`)
- Defines domain types and Zod validation schemas.
- Source of truth for input validation (e.g. sign-in/sign-up forms).

### 2) API (`api/`)
- Contains direct integration calls to external services (Supabase).
- Handles raw request/response and throws on service errors.
- Should not contain UI logic.

### 3) Repository (`repository/`)
- Defines a **repository interface** (contract) and a concrete implementation.
- Acts as the data-access boundary for the feature.
- UI/hooks should depend on the repository contract, not directly on service SDK calls.

Example:

```ts
export interface AuthRepository {
  getCurrentSession: typeof authApi.getCurrentSession;
  signIn: typeof authApi.signIn;
  signUp: typeof authApi.signUp;
  signOut: typeof authApi.signOut;
}
```

### 4) Store (`store/`)
- Holds client-side feature state using Zustand.
- For auth, stores session-derived state like `status`, `userId`, `email`, and initialization flag.

### 5) Hooks / Provider (`hooks/`, `provider/`)
- Hooks expose feature actions/state to screens/components.
- Provider wires initialization/lifecycle concerns (session bootstrap, auth subscriptions, etc.).

### 6) App Routes (`src/app/`)
- Screens and navigation only.
- Routes consume module hooks/store; they should not call Supabase directly.
- Root layout gates routes based on auth state (`(auth)` vs `(app)`).

## Data Flow

```text
Screen / Route
    -> Hook / Provider
        -> Repository (interface)
            -> API
                -> Supabase client
```

State flow:
- Supabase/session result -> repository/api -> store update -> route guard/UI re-render.

## Path Aliases

Configured in `tsconfig.json`:

- `@/*` -> `./src/*`
- `@/assets/*` -> `./assets/*`
- `@/theme/*` -> `./theme/*`

Use aliases for internal imports to keep paths stable.

## Environment Variables

Supabase client requires:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_KEY`

These are read in `src/lib/supabase/client.ts`.

## Conventions

- Keep modules feature-scoped and self-contained.
- Add a repository interface for every repository (`<Feature>Repository`) and type the exported implementation with it.
- Keep Supabase/SDK calls in `api/`; keep UI out of `api/` and `repository/`.
- Validate user input with Zod schemas in `schema/`.
- Use Zustand for local/client state and React Query for async server state.
- Keep route files focused on layout/navigation and screen composition.

## Adding a New Feature Module

1. Create `src/modules/<feature>/` with the needed layers (`schema`, `api`, `repository`, `store`, `hooks`, etc.).
2. Define domain types/schemas in `schema/`.
3. Implement external calls in `api/`.
4. Add a repository interface and concrete repository in `repository/`.
5. Expose UI-facing logic via hooks/provider/store.
6. Consume the module from `src/app` routes/components.
