# push — notifications → FCM (Android)

Supabase Edge Function. A Database Webhook on `notifications` INSERT calls
this function, which fans out to the user's Android FCM tokens via FCM HTTP v1.

## Secrets (Supabase dashboard → Edge Functions → Secrets, or CLI)

- `SUPABASE_URL` — set automatically by Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` — set automatically by Supabase.
- `PUSH_WEBHOOK_SECRET` — any long random string; must match the
  `x-webhook-secret` header on the webhook.
- `FCM_SERVICE_ACCOUNT` — the whole service-account JSON, one line.

## Deploy

```sh
supabase functions deploy push --no-verify-jwt
supabase secrets set FCM_SERVICE_ACCOUNT="$(cat sa.json)" PUSH_WEBHOOK_SECRET=...
```

`sa.json` is the Firebase service-account key and must never be committed.

## Behaviour

- Verifies `x-webhook-secret`, else 401.
- Loads `device_tokens` for `record.user_id` where `platform = 'android'`.
- Sends one FCM HTTP v1 message per token (`arrange-default` channel,
  high priority, `data` carries kind/sheetId/lineId/issueId/requestId).
- Deletes tokens FCM reports as `UNREGISTERED` / `INVALID_ARGUMENT`.
- Returns 200 after processing (500 only for config errors).
- Logs `notif <id> → <n> tokens, <ok>/<fail>` per insert.
