# InWhen

Godown inventory control. A Floor Manager writes Inward and Outward sheets;
each sheet is assigned to one Picker who walks the racks, scans, counts, and
confirms — stock moves at that confirmation, and managers can also correct
counts directly with `adjust_stock`. Outward sheets close when the FM
confirms receipt of the trolley. Nothing is ever deleted.

## Architecture

React Native (iOS + Android) talks to Supabase (Auth, Postgres, Storage,
Edge Functions). The app holds no business rules of its own: writes go
through `security definer` RPCs (`supabase/migrations/006_rpcs.sql`,
`007_adjust.sql`, `012_sku_racks.sql`, `013_backlog.sql`) that enforce
permissions, state machines, and stock invariants (`0 ≤ qty_reserved ≤
on_hand`, one `movements` row per stock change), or through direct table
writes under RLS. RPC writes cover sheets, lines, issues, catalog requests,
rack requests, backlog receive/reissue/write-off, notifications, device
tokens, rack fill, rack QR rotation and stock adjustments. Direct table
writes cover racks, SKUs, `profiles.active`, `godowns.name` and
`skus.image_path`. The store (`src/store/`) composes those calls into
actions split across `sessionCtx`/`catalogCtx`/`workCtx`/`actionsCtx`
(`useSession`/`useCatalog`/`useWork`/`useActions`) and refreshes via focus
+ foreground + 20 s `poll_changes(p_since)` deltas merged by id (full
snapshot only on login, foreground after > 10 min, or pull-to-refresh) —
no Realtime. Push (Android FCM) is additive; the in-app notification centre
always works. Scanning is camera-only (Vision Camera).

## Setup

```bash
cp src/lib/env.example.ts src/lib/env.ts   # fill in SUPABASE_URL + ANON_KEY
yarn install
npx playwright install chromium  # design frame renderer only (Step 5b+)
cd ios && pod install && cd ..             # iOS only
```

Node 20 (see `.nvmrc`). Android `minSdkVersion` is 24; iOS deployment target is 15.5, and
every pod builds under the old architecture (`RCT_NEW_ARCH_ENABLED = 0`).

### Fonts

Two families ship, both registered by hand (no `react-native-asset` step is
needed — do not run it, it would rewrite the Xcode project):

- **Onest** 400 / 500 / 600 — the app's typeface. Three static instances cut
  from the Onest variable font, in `assets/fonts/`, copied into
  `android/app/src/main/assets/fonts/` and `ios/InWhen/Fonts/`, and
  listed in `UIAppFonts` in `Info.plist`. SIL OFL 1.1
  (`assets/fonts/Onest-OFL.txt`).
- **Noto Sans** Telugu + Devanagari, 400 / 500 — because Onest carries no
  glyphs for those scripts, so a Telugu or Hindi line is set entirely in the
  fallback rather than mixing metrics. `src/ui/useLang.ts` picks the family
  per language; the licence files sit beside the fonts.

There is no bold: `600` is the heaviest weight, and it is what the design's
`pcode` / `pcount` roles use. Archivo was removed in Step 12 — nothing
referenced it.

### Demo data

`supabase/verify/seed_demo.sql` creates six racks, six SKUs, four users
(`manager@` / `fm@` / `picker1@` / `picker2@demo.local`, password
`demo1234`) and one assigned IN sheet plus one empty OUT draft. It is **not**
rolled back — it is a test-project script.

## Design renders

`design/pages/` are the Round 5 source of truth. `npm run render`
screenshots their frames at 2× into `design/renders/<step>/`
(rendered, never committed — see `.gitignore`):

```bash
npm run render -- 03-picker step5        # a screen page
npm run render -- 09-checklist step12    # the grid audits
npm run render -- 07-flows step12        # the three end-to-end boards
npm run compare -- step5   # stitch design | app screenshots side by side
```

A board with no phone frames is legal (`02-system` is four specification
boards, `09-checklist` opens with a text checklist), so the renderer waits for
every board's iframe to be attached rather than for a frame per board.
`npm run compare` wants `design/renders/<step>/compare/app-<frame>.png` for
each frame — see `docs/TEST-PLAN.md` for the session that produces them.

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
10. `supabase/migrations/010_lockdown.sql` — revoke-then-grant lockdown.
11. `supabase/migrations/011_i18n.sql` — coded errors, `set_my_lang`,
    notification `params`, full RPC bodies.
12. `supabase/migrations/012a_enums.sql` — run FIRST, alone; then
    `supabase/migrations/012_sku_racks.sql` — SKU↔rack links, rack
    requests, `create_sku`, new `approve_catalog_request` shape.
13. `supabase/migrations/013a_enums.sql` — run FIRST, alone; then
    `supabase/migrations/013_rack_request_ids.sql` and
    `supabase/migrations/013_backlog.sql` (either order) — desk queue.
14. `supabase/migrations/014_poll.sql` — `updated_at` + touch triggers on
    rack_stock/sheet_lines/issues/requests/rack_requests/backlog,
    `poll_changes(p_since)` delta RPC, 012 re-grants. Re-runnable.
15. `supabase/migrations/015_delete_draft.sql` — `delete_draft` hard
   delete for own drafts (lines, issues, events, overrides cascade).
16. `supabase/migrations/016_mixed_parcel.sql` — mixed-parcel columns
   (`parcel_id`, `parcel_expected`, `parcel_sealed`) on `sheet_lines`,
   parcel-safe `add_sheet_line`, new `add_parcel_line` + `seal_parcel`,
   `poll_changes` carries the parcel columns. Re-runnable.
17. `supabase/migrations/017_pick_sandwich.sql` — pick sandwich: `confirm_line`
   drops its 5-arg shape (no bypass overload) and enforces mandatory item
   barcode (`ITEM_REQUIRED`) + mandatory close rack scan (`CLOSE_RACK_REQUIRED` /
   `CLOSE_RACK_MISMATCH`). Re-runnable.

Then verify: `supabase/verify/005_verify.sql`, `supabase/verify/006_smoke.sql`,
`supabase/verify/007_smoke.sql` (ends `SMOKE OK`), `supabase/verify/008_verify.sql`
(EXPECTED comments per role).
Demo data (optional, not rolled back): `supabase/verify/seed_demo.sql`.

## Build

```bash
npm run ios        # Xcode simulator or device
npm run android    # ./gradlew assembleDebug
npm run start      # Metro
npm test           # 688 jest tests: tokens, selectors, platform, screens
npm run lint       # eslint, zero errors
```

Release builds: see `docs/RELEASE.md`. Android push is conditional — the
`com.google.gms.google-services` plugin is applied only when
`android/app/google-services.json` exists, and without it the build prints
`Push disabled: …` and runs without FCM (the in-app notification centre
still works).

## Docs

| Doc | What it is |
|---|---|
| `docs/DESIGN.md` | The design system: tokens, primitives, platform adapters |
| `docs/SPEC.md` | Product spec v2 (sheets) — the contract |
| `docs/APP-ARCH.md` | Architecture, file map, tab → stack → screen, store surface |
| `docs/PARITY.md` | All 34 screens against their frames, plus the open gaps |
| `docs/MVP.md` | Original MVP spec (superseded; §7 + §10 binding) |
| `docs/GAPS.md` | SPEC audit — what is done, partial, missing |
| `docs/TEST-PLAN.md` | The manual session: screens against frames, then 33 flows |
| `docs/RUNBOOK.md` | Onboarding a real godown + daily ops + recovery |
| `docs/RELEASE.md` | Keystores, signing, TestFlight |
| `docs/PUSH-SETUP.md` | FCM / push edge function |
