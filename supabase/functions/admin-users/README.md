# admin-users — staff creation via auth.admin (service role)

Edge Function that replaces the `create_staff` / `reset_staff_password` RPCs
(which write directly to `auth.users`). Same request/response shapes as the
two RPCs; the app flips with `ADMIN_FUNCTIONS` in `src/lib/env.ts`.

## Request shapes

All calls are `POST` with the caller's JWT as `Authorization: Bearer <token>`.

Create (returns the new user id, like `create_staff → uuid`):

```json
{"action": "create", "p_name": "Name", "p_email": "a@b.c", "p_password": "secret1", "p_template": "picker"}
```

Reset (empty success object, like `reset_staff_password → void`):

```json
{"action": "reset", "p_user": "<uuid>", "p_password": "secret12"}
```

Errors are `{error: "<sentence>"}` with the same strings the RPCs raise
(`Not signed in`, `Missing manage_users`, `Name is required`,
`Email is required`, `Password must be at least 6 characters`,
`That email already exists`, `Unknown user`).

## Deploy

```sh
supabase functions deploy admin-users
supabase secrets set SUPABASE_ANON_KEY=... # set automatically on hosted
# SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set automatically.
```

Then flip the app flag (no code change):

```ts
// src/lib/env.ts
export const ADMIN_FUNCTIONS = true;
```

Until the function is deployed, leave `ADMIN_FUNCTIONS = false` and the app
keeps calling the old RPCs.
