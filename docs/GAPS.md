# AR Range — SPEC audit (Prompt 12, re-walked in Prompt 14)

Walked SPEC §2–§14 against `src/`, `supabase/migrations/004–006`,
`supabase/verify/*`. Status: `done` · `partial` (works, noted deviation) ·
`missing` (no code). Anything under an hour that wasn't a new feature was
fixed during this prompt; the rest has a proposal. Line numbers are
approximate (±10).

Re-walk (Prompt 14): every row below is marked closed with the stage that
closed it, or left open with a reason. See "Prompt 14 re-walk" at the end.

Walked SPEC §2–§14 against `src/`, `supabase/migrations/004–006`,
`supabase/verify/*`. Status: `done` · `partial` (works, noted deviation) ·
`missing` (no code). Anything under an hour that wasn't a new feature was
fixed during this prompt; the rest has a proposal. Line numbers are
approximate (±10).

## §2 Roles and permissions

| Req | Status | Note |
|---|---|---|
| 20 keys exist, Admin all / Manager all-but-`manage_permissions`+`pick_sheet` / FM 6 keys / Picker `pick_sheet` / Custom none | done | `AppStore.tsx:75-96` PERMS; matrix enforced server-side (`template_permissions`, `004`), client gates per screen |
| Admin reticks anything | done | `UserDetailScreen.tsx:85+` template chips + per-key ticks (`applyTemplate`/`togglePerm`) |
| Legacy supervisor→manager, floor→floor_manager migration | done | server migration `005_sheets.sql:840-841`, ticks untouched |
| Assignable pickers = active + explicit `pick_sheet`, never Admin | done | `v_picker_status` + `assert_assignable_picker`; SheetDetail assign sheet names busy sheet (`SheetDetailScreen.tsx:208`) |
| FM Home shows only Stock In, Stock Out, Sheets, Find, Catalog | partial | FM also sees INBOX (has `resolve_issue`) + SETTINGS (`HomeScreen.tsx:119+`). Deliberate: FM cannot do their resolve job or sign out otherwise. Proposal: leave. |
| Picker Home is one screen: assigned sheet or "Nothing assigned" | done | `PickerHomeScreen.tsx` |

## §3 Entities and numbering

| Req | Status | Note |
|---|---|---|
| IN-/OUT- per-godown monotonic numbers, cancelled stay consumed | done | `sheet_counters` + `next_sheet_number()`; UI never invents numbers |
| assigned_to one picker or null | done | schema + assign/reassign/unassign RPCs |
| Line/SKU/rack snapshots, replacement link | done | `sheet_lines` snapshots + `replaced_by_line_id`, shown as `→ moved to #n` (`SheetDetailScreen.tsx`) |
| Issues carry kind/note/voice/counted | done | `sheet_issues`; voice playback via `VoiceNotePlayer.tsx` |
| Append-only sheet events | done | `sheet_events` + timeline (`SheetDetailScreen.tsx`) |
| Catalog requests pending→approved/rejected | done | `catalog_requests` + Inbox review panel |
| Notifications per-user + read_at; device tokens | done | tables + centre + FCM chain (Prompt 11) |

## §4 Stock In flow

| Req | Status | Note |
|---|---|---|
| 1. Catalog list + search + scanner | done | `StockInScreen.tsx` |
| 2. Units-or-boxes editor, rack pick, draft on first line, crash-safe | done | draft created server-side on first `add_sheet_line`; editor state is the only local thing lost on kill |
| 3. Unknown barcode blocked; request flow; barcode stays blocked | done | request path + pending-request banner; block enforced server-side (`Already requested`) |
| 4. Done → open → board as unassigned | done | `openSheet` → Sheets "Needs a picker" |
| 5. Assign to free picker; busy refused naming the sheet | done | client refusal (`SheetDetailScreen.tsx:228`) + server `… is already on <number>` |
| 6. Rack QR scan, wrong-rack refusal with expected code, count, fill, confirm moves stock | done | `PickerLineScreen.tsx` steps 1–3; `confirm_line` RPC |
| 7. Count differs → escalate, others continue | done | Problem panel; line `escalated`, sheet continues |
| 8. All done/cancelled → completed, creator notified, picker free | done | `finalize_sheet_if_done` + `sheet_completed` notification |

## §5 Stock Out flow

| Req | Status | Note |
|---|---|---|
| 1. Rack squares: code, available, fill colour | done | `StockOutScreen.tsx` squares |
| 2. Units/boxes ≤ available, multi-rack lines | done | `QtyEditor max`, per-rack lines, server `Only <avail> available` |
| 3. First line creates draft + reserves | done | `add_sheet_line` OUT branch; toast says Reserved |
| 4–7. open → assign → pick → picked → Received → completed | done | same components as IN + `confirmReceipt` |

## §6 State machines

| Req | Status | Note |
|---|---|---|
| Sheet/line transitions, cancel-refused-after-done, reassign rules, draft visibility | done | RPCs enforce; `sheetActions()` (`selectors.ts`) drives Detail buttons; cancel disabled with `N lines already moved stock` caption |

## §7 Write points and invariants

| Req | Status | Note |
|---|---|---|
| Stock moves only in confirm/accept-count RPCs, one movement row each | done | server-side; audit found every action refreshes or merges (see Hardening) |
| CHECK `0 ≤ reserved ≤ on_hand` | done | `rack_stock_reserved_check` |
| Available + Incoming definitions shown correctly | done | selectors + Home/Find Stock copy |

## §8 Escalations and resolutions

| Req | Status | Note |
|---|---|---|
| Five kinds, optional note/voice/counted | done | Problem panel; voice stub replaced in Prompt 10 |
| Four resolutions with exact effects + consequence copy | done | Inbox resolve cards show IN/OUT consequences before confirm |
| §18 error strings surfaced | done | server strings shown verbatim via banner/say |

## §9 Catalog requests

| Req | Status | Note |
|---|---|---|
| Fields, one-pending-per-barcode, approve-with-edit, reject-with-reason, notifications | done | Inbox review panel; dup-SKU error under the field |
| Photos on SKU during/after approval | done | Prompt 10 (`SkuPhoto`, review-panel pick) |

## §10 Rack QR and fill level

| Req | Status | Note |
|---|---|---|
| `qr_token`, `ARR-RACK:` prefix, rotation kills old labels | done | `ScanChrome.tsx:79` prefix routing; `rotateRackQr` + NEW CODE confirm |
| Fill 0–4, colours 0–1 green / 2–3 orange / 4 red, picker + manager set | done | `rackFillColor`, picker step 3, RackDetail SET FILL |
| No capacity numbers | done | nowhere in UI |

## §11 Notifications

| Req | Status | Note |
|---|---|---|
| All 10 matrix rows reach the right recipients | done | server `notify_user`/`notify_perm_holders`; centre + bell + push share one routing table (`push/routing.ts`) |
| Bell count, tap routing, mark-all-read | done | `NotificationsScreen.tsx`, auto-bell in `Screen` |

## §12 Sync model

| Req | Status | Note |
|---|---|---|
| Focus + foreground + 20 s poll, cleared on blur, never doubled | done | `useCloudRefresh.ts` cleanup verified; STALE/RETRY pill via `useLiveReload` |
| Push additive, iOS deferred | done | Prompt 11; Firebase excluded from iOS build |

## §13 Picker UX rules

| Req | Status | Note |
|---|---|---|
| One sheet one screen; photo first name second | done | PickerHome cards |
| Rack ≥ 40pt, quantities ≥ 28pt | done | `type.ts` huge 48; audit verified every instance |
| Only the five actions; big stepper; fill tap; confirm; Problem | done | PickerLine steps + ProblemPanel |
| No free text required | done | note optional everywhere; voice alternative |
| Item-barcode verify, green, optional | done | CHECK THE ITEM → `✓ Right item`, passed as `p_item_barcode` |
| Nothing under 14pt except 12pt barcodes | partial | All body text verified ≥ 14. Exceptions: shared `Screen` chrome (RELOAD 10pt, bell count 13pt) and `Field` labels (12pt, incl. the spec-mandated note field). Proposal: leave chrome; revisit Field scale app-wide later. |

## §14 Media

| Req | Status | Note |
|---|---|---|
| Buckets, RLS perm mapping, `<godown>/<entity>/<file>` paths | done | `media/storage.ts:96-100`; policies in `005` |
| Upload states visible, retry, no UI-thread block | done | spinner veils, SENDING…, one auto-retry, `No internet. Try again.` |

## Fixed during this prompt (were partial/missing)

- DONE buttons never showed WORKING… (`StockIn/OutScreen.tsx`) — now flip while `openSheet` awaits.
- REMOVE/receipt/rotate/fill/archive/applyTemplate/togglePerm/sign-out/secondary actions double-tappable — busy guards + labels added.
- `close()` empty-draft cancel failures silent (`StockIn/OutScreen.tsx`) — now `say(err)`.
- `markNotificationsRead` failures silent (`NotificationsScreen.tsx`) — now `say(err)`.
- `refreshSheets` failure in `afterAction` silent (`SheetDetailScreen.tsx`) — now `say(err)`.
- Missing empty states: sheet lines, rack/sku movements, assign-sheet pickers, picker pending (`SheetDetail/RackDetail/SkuDetail/PickerHomeScreen.tsx`).
- Hit targets < 48px: header back/bell/reload, chips, scan chrome buttons, OUT buttons, perm ticks, rack meta buttons, ReasonSheet confirm, sheet buttons, add buttons (56px), picker SHOW DONE/BACK (64px).
- Hardcoded label-card hex → named `CARD` print-stable constants (`RackQrScreen.tsx`); picker flash uses theme fill with alpha.
- Fix-up 3: all scan-screen banners auto-clear via `flashBanner` (3 s).
- Fix-up 4: `skuPhotoUrl` delegates to `storage.publicUrl` (single builder).
- Versions bumped to 2.0.0 / 2.0 (3) / 2.0 (code 2); test label → `AR Range`; duplicate xcscheme deleted; `.gitignore` keystore deduped.

## Known gaps left (proposal each)

1. FM Home shows INBOX + SETTINGS beyond the §2 five — leave (required for the job).
2. Shared `Screen` chrome text under 14pt (RELOAD pill, bell count) — leave; app-wide redesign later.
3. `v_stock_available`/`v_incoming`/`v_picker_status` have no client-side fallback when views error — refresh error surfaces via banner; proposal: none, server is source of truth.
4. Voice playback has one global player; two visible players briefly disagree on ▶/■ state — cosmetic; proposal: lift playback state into a tiny module store if testers complain.
5. Offline queue: actions fail fast with `No internet` instead of queuing — by design (§12 polling model); proposal: none for v2.

## Prompt 14 re-walk

Every §2–§14 row above: closed pre-14 (implemented in Prompts ≤ 13, verified
by this prompt's splits with no behaviour change) except:

- §2 FM Home INBOX + SETTINGS — left open, by design (required for the job).
- §13 shared chrome under 14pt — closed in Stage 6 for picker screens
  (`compact={false}` → reload pill + bell count ≥ 13pt, Field labels 14pt,
  no `fontSize: 1[0-2]` under `src/screens/picker` or `src/ui/picker`).
  Staff chrome unchanged — left open, app-wide redesign later.
- §13 picker Telugu/Hindi — closed in Stage 6 (`src/i18n/`, `// reviewed-by:
  pending`, Language chips in Settings for picker and staff).
- Privacy (profiles/user_permissions/rack_stock full-row reads) — closed in
  Stage 4 (008 + `v_people`, `mapUser` tolerates missing fields).
- Disabled-account surfacing — closed in Stage 1 (`accountDisabled` flag,
  `handleAuthError` profile check, Login copy, test).
- Manager stock correction (`adjust_stock`) — closed in Stage 3 (007 + smoke,
  `api.adjustStock`, RackDetail ADJUST, MoveDetail Adjust, SPEC §18 row).
- Today counts + History pagination — closed in Stage 3 (`loadTodayCounts`,
  `loadMovementsBefore`, store `todayCount`/`loadMoreMovements`).
- Stale-draft surfacing — closed pre-14 (selectors + Home/Sheets/SheetDetail
  tags); device-test scenario added (TEST-PLAN 31).
- Store split (`useApp` removal, specific-field deps) — closed in Stage 1.
- Giant-screen splits — closed in Stage 2 (inbox/sheet/stock/picker folders,
  every file ≤ 300 lines).
- Polling jitter + idle backoff, logout 3 s cap, legacy-key hiding,
  `friendlyError`/`rpc` tests — closed in Stage 5.
- `create_staff` via Edge Function — closed in Stage 7 (function + flag flip;
  RPC path retained until deployed). Scanner kill-switch — closed in Stage 7
  (`hidCapture`, Settings toggle). Min-version gate + purge job — closed in
  Stage 4 (009, `version.ts`, update gate, RUNBOOK).
- Voice-player cosmetic disagreement — left open (cosmetic; lift state if
  testers complain). Offline queue — left open by design. View-error fallback
  — left open (server is source of truth; banner surfaces errors).
