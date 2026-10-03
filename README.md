# AR Range

Godown inventory control. A Floor Manager writes Inward and Outward sheets;
each sheet is assigned to one Picker who walks the racks, scans, counts, and
confirms — stock moves at that confirmation and nowhere else. Outward sheets
close when the FM confirms receipt of the trolley. Nothing is ever deleted.

## Architecture

React Native (iOS + Android) talks to Supabase (Auth, Postgres, Storage,
Edge Functions). The app holds no business rules of its own: every write
goes through a `security definer` RPC in `supabase/migrations/006_rpcs.sql`
that enforces permissions, state machines, and stock invariants
(`0 ≤ qty_reserved ≤ on_hand`, one `movements` row per stock change). The
store (`src/store/`) composes those RPCs into actions and refreshes via
focus + foreground + 20 s polling — no Realtime. Push (Android FCM) is
additive; the in-app notification centre always works. Hardware scanner
ingress (Zebra imager / Bluetooth HID keyboard-wedge) is enabled only while
a scan screen is focused.

## Setup

```bash
cp src/lib/env.example.ts src/lib/env.ts   # fill in SUPABASE_URL + ANON_KEY
npm install
npx playwright install chromium  # design frame renderer only (Step 5b+)
cd ios && pod install && cd ..             # iOS only
```

## Design renders

`design/pages/` are the Round 5 source of truth. `npm run render`
screenshots their frames at 2× into `design/renders/<step>/`
(rendered, never committed — see `.gitignore`):

```bash
npm run render -- 03-picker step5
npm run compare -- step5   # stitch design | app screenshots side by side
```

## Migrations

Run in order in the Supabase SQL Editor — each depends on the previous:

1. `supabase/migrations/001_init.sql` — org, godown, profiles, permissions,
   racks, SKUs, rack_stock, movements, scan_sessions, admin bootstrap.
2. `supabase/migrations/002_undo_and_staff.sql` — undo RPCs, `create_staff`,
   `reset_staff_password`, `apply_role_template`, `set_permission`.
3. `supabase/migrations/003_reset_password.sql` — password reset plumbing.
4. `supabase/migrations/004_enums.sql` — new permission keys, role
   templates, sheet/line/issue/request/notification/event enums.
5. `supabase/migrations/005_sheets.sql` — sheet tables, views, helpers,
   RLS, storage buckets, legacy role migration.
6. `supabase/migrations/006_rpcs.sql` — every write RPC.
7. `supabase/migrations/007_adjust.sql` — `adjust_stock` manager correction.
8. `supabase/migrations/008_privacy.sql` — privacy RLS + `v_people` names view.
8b. `supabase/migrations/008b_picker_status.sql` — run AFTER 008: rebuilds
    `v_picker_status` so it never depends on the caller's permission reads
    (`drop view if exists` … `create view` … `security_invoker = false` …
    `grant` … `notify pgrst`).
9. `supabase/migrations/009_config_maintenance.sql` — `app_config` min-version
   + notice, `purge_old_notifications()` + nightly `pg_cron` schedule.

Then verify: `supabase/verify/005_verify.sql`, `supabase/verify/006_smoke.sql`,
`supabase/verify/007_smoke.sql` (ends `SMOKE OK`), `supabase/verify/008_verify.sql`
(EXPECTED comments per role).
Demo data (optional, not rolled back): `supabase/verify/seed_demo.sql`.

## Build

```bash
npm run ios        # Xcode simulator or device
npm run android    # ./gradlew assembleDebug
npm run start      # Metro
```

Release builds: see `docs/RELEASE.md`.

## Docs

| Doc | What it is |
|---|---|
| `docs/SPEC.md` | Product spec v2 (sheets) — the contract |
| `docs/APP-ARCH.md` | Architecture, file map, store surface |
| `docs/MVP.md` | Original MVP spec (superseded; §7 + §10 binding) |
| `docs/GAPS.md` | SPEC audit — what is done, partial, missing |
| `docs/TEST-PLAN.md` | 26-scenario device test plan |
| `docs/RUNBOOK.md` | Onboarding a real godown + daily ops + recovery |
| `docs/RELEASE.md` | Keystores, signing, TestFlight |
| `docs/PUSH-SETUP.md` | FCM / push edge function |
