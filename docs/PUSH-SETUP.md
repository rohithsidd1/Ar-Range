# AR Range — Push setup (Android FCM via Supabase Edge Function)

Status: app code is done (Prompt 11). The human steps below need a Firebase
project and an Android device; until then the app works on polling alone and
Android builds fail fast with a clear message when `google-services.json`
is absent.

## 0. Prerequisites (human, Firebase console — not done yet)

- Create a Firebase project, add an Android app with package
  `com.arrangescanner`, download `google-services.json` into
  `android/app/google-services.json` (safe to commit; an `.example` is tracked).
- Project settings → Service accounts → Generate new private key → save as
  `sa.json` **outside the repo** (never commit).

## 1. Supabase CLI

```sh
npm i -g supabase
supabase login
supabase link --project-ref <ref>
```

## 2. Deploy the function and set secrets

From the repo root:

```sh
supabase functions deploy push --no-verify-jwt
supabase secrets set FCM_SERVICE_ACCOUNT="$(cat /path/to/sa.json)"
supabase secrets set PUSH_WEBHOOK_SECRET="$(openssl rand -hex 32)"
```

Note the secret value — the next step needs the same string.

## 3. Database webhook

Supabase dashboard → Database → Webhooks → Create:

- Table: `notifications`
- Events: Insert
- Type: HTTP request, method POST
- URL: `https://<ref>.supabase.co/functions/v1/push`
- HTTP Headers: `x-webhook-secret: <secret from step 2>`
- Timeout: 5000 ms

## 4. Test

```sql
insert into public.notifications
  (godown_id, user_id, kind, title, body)
values (
  (select godown_id from public.profiles where id = auth.uid()),
  auth.uid(), 'sheet_assigned', 'Push test', 'If this arrives, the chain works.'
);
```

The phone shows a push within seconds. Tapping it deep-links per the
routing table (SPEC §19). Check Edge Function logs for
`notif <id> → <n> tokens, <ok>/<fail>`.

## 5. Troubleshooting

| Symptom | Likely cause → fix |
|---|---|
| No `device_tokens` row for the user | App never got a token: reinstall, accept notifications on first login, check `adb logcat` for RNFB errors |
| Webhook never fires | Webhook disabled or wrong table/event; check Database → Webhooks → Logs |
| Function logs 401 | `x-webhook-secret` header ≠ `PUSH_WEBHOOK_SECRET` secret |
| Function logs 500 `push not configured` | A secret is missing (`supabase secrets list`) |
| FCM error, wrong project id | `FCM_SERVICE_ACCOUNT` belongs to another project; regenerate the key |
| Token deleted each send (`UNREGISTERED`) | Stale install; reinstall the app so `onTokenRefresh` registers a fresh token |
| Tap does nothing | `data` missing fields; `pendingRoute` only fires when the navigator is ready — cold-start taps resolve after the first snapshot |
