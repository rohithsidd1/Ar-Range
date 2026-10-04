# AR Range — App Architecture

**After Step 12 (cleanup, parity audit, docs).** What each directory is
responsible for, the tab → stack → screen map, and the three rules a screen
may not break. The screen-level parity audit is `docs/PARITY.md`; the design
system is `docs/DESIGN.md`.

## File map of `src/`

- `lib/supabase.ts` — the single Supabase client. Imported only by `lib/api.ts`, `lib/cloud.ts`, `store/AppStore.tsx`, `store/actions/admin.ts`, `src/media/storage.ts`.
- `media/storage.ts` — uploads (`uploadFile` with 30 s timeout + one network retry), URL helpers (`publicUrl` for `sku-photos`, cached `signedUrl` for `voice-notes`), path builders (`skuPhotoPath`, `voicePath` as `<godown>/<entity>/<timestamp>.<ext>`).
- `media/useSkuPhoto.ts` — `{supported, state, pick, upload}`; ActionSheet camera/gallery choice, 1024 px cap, JPEG upload.
- `media/useVoiceNote.ts` — `{supported, state, seconds, duration, playing, localUri, start, stop, discard, upload, play, stopPlay}`; AAC `.m4a` mono 32 kbps, 30 s auto-stop, shared recorder/player singletons.
- `lib/cloud.ts` — reads + mappers. `loadGodown()` (full snapshot) reads names from `v_people` and full `profiles` rows only when the caller holds a full-row permission (`manage_users`, `manage_permissions`, `assign_sheet`, `resolve_issue`, `approve_catalog`, `confirm_receipt`); `mapUser` tolerates missing `email`/`last_seen_at` (`—`). Also loads `app_config.min_version`/`notice`. `loadSheets()` (cheap poll), `loadInventory()`, `loadPeople()` (via `loadGodown`), `loadSheetEvents(sheetId)`, `loadTodayCounts(godownId)`, `loadMovementsBefore(godownId, beforeIso)`. Row mappers shared with `api.ts`.
- `lib/api.ts` — writes. One camelCase wrapper per SPEC §18 RPC. Returns `{ok, data} | {ok, error}` with `friendlyError()`. Never imported by screens directly — only the store calls it. Every `supabase.rpc` call goes through one `rpc()` helper that adds a 15 s `Promise.race` timeout (a lost response can never hang a button) and, on a `^Not signed in` error, verifies the session and signs out so `AppStoreProvider` lands on Login.
- `lib/idempotent.ts` — `isAlreadyDone(msg, chosenName?)`. Matches the SPEC §18 "already recorded" error strings (`^Line already (done|cancelled)`, `^Already raised`, `^Nothing to receive`, `^Sheet is already (completed|cancelled|picked)`, `^Request already (approved|rejected)`, and `^Already assigned to <name>` only when the name is the picker just chosen). Screens that match treat the error as success: refresh, haptic, toast `Already recorded`, navigate back. Call sites: `PickerLineScreen.doConfirm`, `ProblemPanel.sendWithVoice`, `SheetDetail` assign/receive/cancel, `Inbox` resolve/approve/reject/receive.
- `lib/errorCode.ts` — `errorFingerprint(error)` → `ERR-XXXX`, FNV-1a over `error.name + message`, four hex characters. The crash card's quotable code (`4 — Something broke`): the same crash prints the same code on every device and build, so a report can quote it. Deliberately not derived from the stack, which is line-numbered and minified in release. `errorCode.test.ts` pins the hash against its published vectors.
- `lib/report.ts` — `reportError(error, {screen, meId})` (console.error in dev, no-op in release; `// hook Sentry/Crashlytics here`) plus `installGlobalHandler()`, wired in `App.tsx` to `ErrorUtils.setGlobalHandler`.
- `ui/ErrorBoundary.tsx` — class `ErrorBoundary` + `withBoundary(Screen, name)` HOC. `App.tsx` wraps `AppContent` in one and every `Stack.Screen` in its own, so a broken screen never kills the app. Fallback: `Something broke on this screen.`, the message in a 12pt monospace box with COPY, GO HOME (reset to the role's home) and RELOAD DATA (`refreshCloud`).
- `lib/version.ts` — `appVersion()` (from `package.json`) + `isBelowMinVersion(app, min)`. `App.tsx` blocks on `minVersion` from `loadGodown`: full-screen `Update required` (20pt) + `notice` + `RELOAD`, no navigator. Settings Profile row shows `v<appVersion>`. Store carries `minVersion`/`configNotice`.
- `lib/env.ts`, `lib/env.example.ts` — Supabase URL/anon key.
- `store/types.ts` — all shared types, including the `AppStore` public-surface interface. `Permission` (20 keys), `RoleTemplate` + `ROLE_LABEL`, `Rack` (fill/QR), `Sku` (imagePath), `StockCell`/`StockMap` (keyed by rack code → sku code), `Sheet`/`SheetLine`/`SheetIssue`/`SheetEvent`/`CatalogRequest`/`AppNotification`/`PickerStatus`, `ActionSheet` (UI overlay, ex-`Sheet`).
- `store/selectors.ts` — pure helpers: `sheetDerived`, `activeSheets`, `recentSheets`, `myDrafts`, `myActiveSheet`, `freePickers`, `openIssues`, `pendingRequests`, `isPickerOnly`, `availableOn`, `racksHolding`, `rackFillColor`, `qtyCell`, `incomingUnits`, `reservedUnits`, `draftAgeMinutes` / `isStaleDraft` / `ageLabel` (a draft or unassigned open sheet older than 4 h — tagged STALE on the Sheets board and Sheet Detail, and counted in Home's `N stale sheets holding stock`), `sheetActions(sheet, me, can)` (status → allowed-actions table for SheetDetail).
- `store/AppStore.tsx` — React Context provider (`AppStoreProvider`, `useApp`, `useAppData`, `useAppUi`; re-exports the `AppStore` type). Owns all state, refresh, auth and selectors; composes write actions from `actions/` into the same public surface. Two contexts (data + UI) so a toast does not re-render data consumers — see "Store contexts" below. `supabase.auth.onAuthStateChange` drives `resetLocal()` on `SIGNED_OUT` (setting `sessionExpired` unless the sign-out was manual) and `refreshCloud()` on `SIGNED_IN`; Login shows `Session expired. Sign in again.` when that flag is set.
- `store/actions/ctx.ts` — shared action context (`snap`, `setters`, `refreshSheets`, `say`) plus `Snapshot`, `upsertById`, perm/api contexts, row mergers, `sheetResult`, `refreshPeople`, `refreshInventory`.
- `store/actions/sheets.ts` — `makeSheetActions`: the 13 sheet RPC actions + `fetchSheetEvents(sheetId)` (uncached timeline read).
- `store/actions/catalog.ts` — `makeCatalogActions`: request/approve/reject catalog actions.
- `store/actions/misc.ts` — `makeMiscActions`: `setRackFill`, `rotateRackQr`, notification + device-token actions.
- `store/actions/admin.ts` — `makeAdminActions`: legacy table writes (racks, users, SKUs, templates, perms).
- `store/useCloudRefresh.ts` — `useCloudRefresh(enabled, mode)` (focus + foreground + 20s interval) and `useLiveReload(enabled, mode)` (adds pull-to-reload + sync bit). `Screen live` keeps working; `mode="full"` only on Home.
- `store/persist.ts` — prefs + time labels.
- `navigation/types.ts` — `StaffRootParamList` (what the one staff stack is built from), `TabParamList` (its five roots), `TAB_ROOT`, and `RootStackParamList` (the union every screen is typed against, which is what `useGo` derives its call shapes from). Sheet routes: `StockIn`, `StockOut`, `Sheets`, `SheetDetail`, `PickerHome`, `PickerLine`, `Inbox`, `Notifications`, `RackQr`, `RackLabels` (route name kept for compatibility; the screen is `LabelsPdfScreen`, PDF-only output via `media/labels.ts`). See "Tabs → root stack → screen" below.
- `navigation/go.ts` — `useGo(screen, params)` over one stack: every detail is `navigate(name, params)`, the five tab roots are `navigate('Tabs', {screen, params})`. `planGo` is the pure resolver both it and `push/routing.ts` use, so a screen call, a push tap and the in-app toast cannot disagree.
- `push/push.ts` — Android-only FCM client (`initPush`, `clearToken`); every export is a no-op returning `false` on iOS, Firebase required lazily.
- `push/routing.ts` — `routeForPush(app, data)` + `PushTarget` union: the kind → screen table shared by the centre and push taps.
- `supabase/functions/push/` — Edge Function (`index.ts`, `deno.json`, `README.md`): webhook → FCM HTTP v1 fan-out.
- `supabase/functions/admin-users/` — Edge Function (`index.ts`, `deno.json`, `README.md`): caller-JWT verify + `manage_users` check (service role), then `auth.admin.createUser` + `profiles` insert + `seed_permissions`, or `auth.admin.updateUserById` for resets; same shapes as the RPCs. `api.createStaff`/`api.resetStaffPassword` call it when `env.ADMIN_FUNCTIONS = true`, else the legacy RPCs (flag flip, no code change).
- `screens/` — one file per route, split by component so every file is ≤300 lines. Groups: `inbox/{InboxScreen,ProblemsTab,RequestsTab,DeskTab,ResolvePanel,ReviewPanel,RecentSection,ResolveChoices,shared}`, `sheet/{SheetDetailScreen,SheetHeader,SheetLines,SheetIssues,SheetActions,SheetTimeline,SheetSheets,useSheetActions,shared}`, `stock/{StockInScreen,StockOutScreen,useStockIn,useStockOut,flows,InLineEditor,OutLineEditor,RackPickerPanel,StockBody,StockPieces,StockSheets,StockStates,selectors,shared}`, `picker/{PickerLineScreen,PickerBody,RackStep,CountStep,FillStep,ScanHandlers,ConfirmHandler,PickerProblemScreen,PickerSettingsScreen,PickerMessagesScreen,strings,shared}` (the picker's `PickerHomeEmpty` states live in `screens/picker/`), `racks/{RackCards,RackParts,RackForm,RackLabel,AdjustPanel,SetFillSheet,strings}`, `inventory/{ItemCards,UserCards,SkuPhotoBlock,strings}`, plus `home/` and `sheets/` (the two Step 10 splits). Single-file screens: Home, Stock (the Racks/Catalog/Find/History sub-tabs), Racks (the list, embedded in Stock), RackDetail, RackQr, LabelsPdfScreen (route `RackLabels`), FindStock, FindScan, Catalog, SkuDetail, History, MovementDetail, Settings, Users, UserDetail, CreateRack, CreateUser, CreateSku, EditRack, Login. The cards in `inventory/ItemCards.tsx` are shared by three screens on purpose — `SkuListCard`, `RackLocationCard` and `CountCard` are drawn identically on `13 — List`, `14 — Item detail`, `16 — Found` and `16 — Arriving`, and `MoveRowCard` on both `14` and `18`, so one component is how those frames stay identical.
- `screens/dev/gallery/` — the dev-only mirror of the design's **Components and states** board (`02-system.html`), split by group in Step 12 because the single file had reached 1,627 lines: `GalleryScreen.tsx` (the shell and the inset probe), `board.tsx` (`Group` / `Spec` / the token tables), `state.ts`, `support.tsx`, `insetProbe.ts`, and `groups/{foundation,controls,headers,content,media,behaviour,type}.tsx`. It is a specimen, not a screen: only the dev `Gallery` route mounts it, and the screen-side rules in `src/platform/__tests__` skip `screens/dev` for exactly that reason — its `Field` and `SearchField` sit outside any `KeyboardShell` on purpose.
- `ui/SkuPhoto.tsx` — `{sku, size, editable?}` photo with letter fallback, `+` badge, spinner overlay; pick → upload → `setSkuPhoto`.
- `i18n/strings.ts` (`en`/`te`/`hi`, `// reviewed-by: pending`) + `i18n/useStrings.ts` (`useStrings()` reads `lang` from prefs/store, default `en`). Step 10 adds the three screens that render BEFORE the store exists — `2 — Sign in`, `3 — Update needed`, `4 — Something broke` — which cannot use a hook, so `i18n/langStore.ts` keeps the resolved language in a module cache written by `loadPrefs` and by the store's `setLang`, and `sharedTr(key)` reads it. First paint before prefs resolve is English.
- `ui/responsive.ts` — every breakpoint fact in one place: the flat 20 gutter, the centred 640 tablet column, the 1280 two-pane split (97 rail / 420 list pane / 24 column gap), the 800 × 360 landscape shell (81 rail / 16 gap / one-row 64-high header / 272 finder plate with a 200 × 80 reticle), `fontScale` with `isLargeText`, and `isTiny` for the 320 budget. `ui/rail.tsx` draws the nav rail (`NavRail`, `RailShell`, `RailSplit`, `PaneRow`, `CardFlow`) and navigates through the same `useGo` the rest of the app uses; `ui/textScale.tsx` forces the text scale for a subtree and is used only by the Gallery's `130 %` board. Covers PickerHome, PickerLine steps, ProblemPanel, picker Settings and picker Notifications chrome; item names, rack codes, numbers and sheet numbers stay dynamic (never translated). `lang` persisted in prefs; Settings (picker and staff) has a `Language` row with three chips. Staff screens stay English.
- `ui/primitives.tsx` — `Screen` takes `compact` (default true); picker screens pass `compact={false}` for 13pt-minimum reload pill + bell count. `Field` label is 14pt. Step 10 adds the responsive behaviour: the centred `contentMax` column on `Screen`/`Toolbar`/`AppHeader`, the one-row root header in wide landscape, `StatRow`/`Stat` wrapping instead of taking an equal share at the 130 % ceiling and at 320, `Tile`'s tail ellipsis, `RackTag`'s `adjustsFontSizeToFit` at 0.8, and `PillRow`, which measures its labels and stacks rather than clip a tag.
- `screens/sheets/SheetsListBody.tsx` — the list half of `22 — *` (free-pickers strip, section groups, skeleton/empty/offline) and the `New sheet` sheet, split out of `SheetsScreen` in Step 10 so the screen stays inside the 300-line budget once the two wide arrangements were added. `screens/picker/PickerHomeWide.tsx` and `PickerHomeEmpty.tsx` are the landscape cards and the no-sheet states of `29 — *`, split for the same reason.
- `ui/VoiceNotePlayer.tsx` — `{path}` ▶/■ + duration over signed URLs; stops on unmount; one active player at a time.
- `scan/` — camera source + hardware ingress. `ScanSourceProvider` carries `hidCapture` (default on, persisted) alongside preference; iOS `HardwareScanner.mm` swizzle is `@try/@catch`-guarded on `sendEvent:` with an `hidCapture` kill-switch; Settings → Scan source shows `Bluetooth gun capture`. `theme/`, `ui/` — design system + `Screen` + `GlobalOverlays` (`Screen` has `mode` and `compact` props; `actionSheet` rename). `utils/` — `search.ts`, `haptics.ts` only.
- `types/images.d.ts` — image module declarations.

## Store public surface

State: `ready`, `godownName`, `meId`, `me`, `users`, `racks`, `skus`, `stock`, `movements`, `sheets`, `issues`, `requests`, `notifications`, `pickers`, `incomingUnits` (sum of incoming), `reservedUnits` (sum of reserved), `unreadCount` (unread notifications), `banner`, `actionSheet`, `toast`, `audit`, `lastUsedRack`, `cloudBusy`, `cloudSyncedAt`, `cloudError`, `sessionExpired`, `accountDisabled` (set by `api.handleAuthError` when a live session has no/disabled profile; Login shows `This account is disabled. Ask admin.`).
Selectors: `can(p)` (my permission tick), `qty(rack, code)` → StockCell, `rackUnits(code)` (on-hand sum), `rackSkus(code)` (count with on-hand), `totalOf(skuCode)` (on-hand sum), `racksWith(skuCode)` (on-hand > 0), `skuByCode`, `skuByBar`, `sheetById(id)`, `linesFor(sheet)`, `derived(sheet)` → total/done/remaining lines, total units, first rack, `activeSheets()`, `recentSheets()`, `myDrafts()`, `myActiveSheet()` (picker's assigned/in_progress sheet), `freePickers()`, `openIssues()`, `pendingRequests()`, `isPickerOnly()`, `availableOn(rack, sku)`, `racksHolding(sku)` (available desc), `rackFillColor(level)` (green/orange/red), `liveSummary()`, `now()`.
Refresh: `refreshCloud()` (full snapshot), `refreshSheets()` (cheap poll).
Auth/admin: `login(email, password)`, `logout()` (races unregister + clearToken against a 3 s timeout, then always `signOut()` + `resetLocal()`), `setGodownName(name)`, `addRack(code, zone, note)`, `updateRack(code, zone, note)`, `archiveRack(code)`, `addUser(name, email, password, template)`, `setUserActive(userId, active)`, `resetPassword(userId, password)`, `addSku({barcode, name, code, pack})`, `updateSku({id, name, pack})`, `applyTemplate(userId, template)`, `togglePerm(userId, key)`. `UserDetail`'s permission groups are the three of `26 — User detail` — Sheets, Racks and items, Admin — with the frames' own short row labels (`invStrings.perm*`). `undo_any` is the Adjust counts row; `stock_in`, `stock_out` and `undo_own` are not offered. Step 12 deleted the store's `PERMS` sentence-label array entirely: nothing rendered it, it had drifted from the screen, and three of its keys are not even offered as ticks. `Permission` (the union) is unchanged and is the contract. An Admin's ticks are disabled (`lockedFor`) because `applyTemplate('Admin')` gives everything and nothing may take it away.
Sheet RPCs (each: local perm check → `api.ts` → merge row → `refreshSheets()` → `null` or error string, no toasts): `createSheet`, `addSheetLine`, `removeSheetLine`, `openSheet`, `assignSheet`, `reassignSheet`, `unassignSheet`, `cancelSheet`, `confirmReceipt`, `confirmLine`, `raiseIssue`, `resolveIssue`, `requestCatalogItem`, `approveCatalogRequest`, `rejectCatalogRequest`, `setRackFill`, `rotateRackQr`, `markNotificationsRead`, `registerDeviceToken`, `unregisterDeviceToken`. `confirmLine`, `resolveIssue`, `confirmReceipt` also `refreshInventory()`; `adjustStock` (perm `undo_any`, `api.adjustStock` → prepend movement → `refreshInventory()`) likewise. `Movement.note`/`createdAt` surfaced; `moveTypeLabel` `adjust` → `ADJ`, `moveQtyLabel` signs `adjust` from before/after; `MovementDetail` shows the signed quantity in its inverted title, the Before/After card, the reason for an adjustment and the sheet card for a sheet-backed move. `cloud.loadTodayCounts(godownId)` (exact head counts per type since local midnight) feeds `todayCount`/`refreshTodayCount` used by Home stats; `cloud.loadMovementsBefore(godownId, beforeIso)` (+100) feeds `loadMoreMovements`/`hasMoreHistory`/`loadingMore` used by `HistoryScreen` `onEndReached` (footer spinner, `Searching loaded rows only · scroll for more` while filtering, `getItemLayout` kept).
UI: `say(text)` (toast), `setBanner(b)` (banner), `setActionSheet(s)` (overlay). `setActionSheet` and every other sheet in the app render through the one `BottomSheet` primitive (`ui/primitives.tsx` → `platform/sheet.tsx`), which is the `@lodev09/react-native-true-sheet` module: sizes `['auto','large']`, the app's own 36×4 grab handle and 28 top radius, native dismiss on scrim/drag/back.

The sheet is prop-driven (`visible`) over an imperative native view, and the three parts of that contract live together in `sheet.tsx`:
- `useEffect([visible])` → `ref.present(sheetSizeIndex(detents))` on true, `ref.dismiss()` on false.
- `onDismiss` (native dismissal) → `onClose()`, so the parent's `visible` returns to false. A `closingRef` guard swallows the ECHO of a declarative `dismiss()`, so one tap cannot close twice.
- `nativeReadyRef` is set by `onMount` and **never cleared**: TrueSheet is declared once and `onMount` fires once, so clearing it on dismissal would strand every second open.
- ONE content root: a fixed head (handle + title) above a single `ScrollView` carrying `nestedScrollEnabled`, which is the view handed to the native `scrollRef`. No sheet body may add a second scroll view, a `maxHeight`, or `flexGrow` — the native `auto` size measures intrinsic height.
- Choice/list sheets pass no `detents` and open `auto`; form sheets (a `Field`, or tall input-driven content) pass `detents={['content','full']}` and open `large`. The toast slice also carries `toastAction: {label, plan} | null` — `5 — In-app toast` gives the pill a tappable `View`, and the plan (not a screen name) comes from `push/routing.ts`'s `planForPushTarget`, the same resolver `useGo` uses, so the toast, the push tap and the startup gate cannot disagree about where a notification lives.

## Polling model

No Realtime. `useCloudRefresh(enabled, mode)` refreshes on screen focus, on app foreground, and every 20s ± 3s jitter while focused (cleared on blur). `recordTouch()` (root `View onStartShouldSetResponderCapture` in `AppContent`, returns false) tracks `lastTouchAt`; after 5 minutes without a touch, polling slows to every 60s until the next touch, which refreshes once immediately. `mode='sheets'` calls `refreshSheets()` (default, every list screen); Home passes `mode='full'` via `<Screen live mode="full">` for `refreshCloud()`.

A screen whose main content is a `FlatList`/`SectionList` calls `useLiveReload` itself and passes the result to `<Screen live list liveState={live}>`: the `list` prop stops `Screen` from wrapping children in its own `ScrollView` (and stops it from registering a second polling interval), and `liveState` still drives the STALE/RETRY pill. The list supplies the `RefreshControl` with `live.busy` / `live.onReload`. So the 20 s timer is never doubled on a screen.

## Store contexts (two providers, one hook surface)

`AppStoreProvider` provides two contexts, each with its own `useMemo` so a consumer only re-renders when its own slice changes:

- `useAppData()` — all godown state, selectors, refresh, and every write action, plus the stable `say` / `setBanner` / `setActionSheet`. The memo deps exclude `toast`, `banner`, `actionSheet`, so a toast does not re-render a data consumer.
- `useAppUi()` — `toast`, `banner`, `actionSheet` and their setters. `GlobalOverlays` and the screens/components that read or set toast/banner/actionSheet (`ProblemPanel`, `RackDetail`, `useSkuPhoto`) use this; every other call site uses `useAppData()` only.
- `useApp()` no longer exists: `useAppData()` and `useAppUi()` replaced it (`grep -rn "useApp()" src` is 0). `useLiveReload` reads `refreshCloud`, `refreshSheets`, `say`, `liveSummary`, `cloudBusy`, `cloudError`, `cloudSyncedAt` individually with specific-field memo deps (never `[app]`).

`say`, `setBanner` and `setActionSheet` are `useCallback`s with empty deps. The four `make*Actions` results are memoised on `actx` (itself memoised on `refreshSheets`), so action identities are stable across renders; they read the `snap` ref for fresh data. `HomeScreen`, `SheetsScreen`, `PickerHomeScreen`, `PickerLineScreen` each carry a `__DEV__` render counter (`console.log('[<Screen>] render #n')`) to prove a toast does not re-render them. `routeForPush` takes only the data slice (`isPickerOnly`, `sheetById`, `meId`, `requests`, `skus`, `skuByBar`). `HomeScreen` grid pads an odd visible cell count with one empty cell (`emptyCell`, same width/border; see grid block).

## Lists

`CatalogScreen`, `HistoryScreen`, `SheetsScreen` (SectionList), `InboxScreen` (one FlatList per tab, wrapped in `InboxList`), `NotificationsScreen`, `UsersScreen`, `RacksScreen`, `PickerHomeScreen` (SectionList of rack groups) and `FindStockScreen` are `FlatList`/`SectionList` with `keyExtractor`, `initialNumToRender={12}`, `windowSize={7}`, `removeClippedSubviews` on Android, and `keyboardShouldPersistTaps="handled"` under a search bar. `CatalogPicker` (the rows inside StockIn/StockOut) is plain mapped rows, never a `FlatList`: it renders inside the stock screens' `ScrollView`, and a virtualised list there is a red box (round 3). `getItemLayout` is used only where rows are a fixed height (History 74). Racks, Catalog and Users render variable-height cards, so they omit `getItemLayout` and set `initialNumToRender` 10–12. Row bodies are `React.memo`. The remaining `ScrollView`s are deliberate: the StockIn/StockOut line editor panels (forms, not lists), the Sheets picker strip (horizontal). `LabelsPdfScreen` is a scroll view: the preview is one card of label tiles, and the PDF is written by `media/labels.ts`, not captured.

## List screens (action placement rule)

Device finding: primary actions must never sit at the bottom of a scrolling
list. The pattern, applied to every list screen:

- Primary create action lives in the header, right side, as an ink-filled
  44 px-high button with a short uppercase label (`+ RACK`, `+ ITEM`,
  `+ USER`). `Screen` takes it as `headerAction`. Never below a list.
- Secondary actions (print, export, mark all read, filters) live in a toolbar
  row directly under the header: left = `SearchBar` (when the screen
  searches), right = one or two text actions in 12 pt uppercase semibold
  (`PDF LABELS`, `MARK ALL READ`). The toolbar is rendered by `Screen` from
  the `toolbar` prop as a sibling above the list, so it never scrolls away
  (sticky by construction; `toolbar2` carries a second line for filter chips).
- Filter chips (zones, roles, types) sit in the second toolbar line.
- Empty state is centred in the body with one sentence and the primary action
  repeated as a full-width button — the only time a primary action appears in
  the body.
- No boxed RELOAD button in any header. The `Screen` sub line already shows
  `LIVE 16:10` / `FETCHING` / `STALE · TAP RETRY`; the sub line is tappable
  (44 px hit area) and triggers reload, with a 10 pt ↻ glyph while busy.
  The bell stays.
- Numbers always carry a unit (`1,140 units`, `2 items`, `3 lines`);
  thousands separators via `toLocaleString('en-IN')`.
- Rows are cards: `color.paper`, 1 px `divider`, 14 px padding, 12 px between
  cards, a `›` chevron on the right when the row navigates.

## Tabs → root stack → screen

The shell is **tabs inside one root native stack**. `src/navigation/types.ts`
is the single source of truth: `StaffRootParamList` (what the root navigator
is built from), `TabParamList` (the five roots) and `TAB_ROOT` (the only
name → tab mapping left).

```
RootStack (native)
├── Tabs                       ← the bottom-tab navigator, nothing else
│   ├── HomeTab   → Home
│   ├── SheetsTab → Sheets
│   ├── InboxTab  → Inbox
│   ├── StockTab  → Stock  (Racks / Catalog / Find / History sub-tabs)
│   └── MoreTab   → More
├── SheetDetail · Notifications · StockIn · StockOut · Sku · RackDetail
├── MoveDetail · Users · UserDetail · CreateUser · Settings · RackLabels
└── CreateRack · EditRack · CreateSku · RackQr · FindScan · Gallery (dev)
```

Picker and signed-out keep their own single stacks (`PickerHome` …, `Login`).

Every screen except the five roots is registered **once**, at the root, so
`useGo(screen, params)` is a plain `navigation.navigate(screen, params)`. The
five roots are the only special case: `useGo` switches tab with
`navigate('Tabs', {screen, params})`, which is a nested navigate and therefore
leaves the root stack — and every tab's own state — untouched. There is no
`TAB_FOR`/`TAB_STACKS` table any more: nothing owns a screen but the stack.

Two consequences worth stating, because both were bugs:

- **Back is always the previous screen.** A detail opened from any tab pushes
  above `Tabs`, so popping returns to the tab that opened it. At a tab root
  there is nothing to pop (a tab index is not history), so
  `platform/back.ts` switches tab or exits.
- **The tab bar needs no hiding logic.** A root screen covers it by
  structure, so `platform/navigation.ts`'s `hiddenFor` and the tab navigator's
  per-tab `tabBarStyle` are gone; `platform/tabbar.tsx` no longer returns
  `null` for a `display: 'none'`.

Tab roots are typed `BottomTabScreenProps<TabParamList, 'HomeTab'>` (etc.);
everything else is `NativeStackScreenProps<RootStackParamList, …>`.

## The three rules a screen may not break

1. **Screens never import `supabase`.** Only `lib/api.ts`, `lib/cloud.ts`,
   `store/AppStore.tsx` (auth + legacy table writes), `store/actions/admin.ts`
   and `media/storage.ts` may. Every write is a store action, and every store
   action is an RPC wrapper.
2. **Screens never branch on `Platform.OS`.** `src/platform` is the only
   place the OS is allowed to matter — one module per behaviour, each with a
   tiny API (`press`, `haptics`, `confirm`, `sheet`, `navigation`, `back`,
   `tabbar`, `edges`, `systemBars`, `scroll`, `keyboard`, `sheet`,
   `sheetSizes`). A
   screen that needs a different press, a back key, an inset or a system-bar
   style asks the adapter. `grep -rn "Platform.OS" src/screens src/ui` is 0,
   asserted by `src/platform/__tests__/nativeConfig.test.ts`; the only three
   survivors in `src` are `push/push.ts` (FCM is Android-only in this build),
   `store/AppStore.tsx` (the `platform:` column the server is told about) and
   `media/useVoiceNote.ts` (a recorder quirk).
3. **Screens never render raw `Text`, `fontSize:`, `fontFamily:` or a hex.**
   `<T v="role">` for text (the ESLint override bans the `Text` import),
   `src/theme/tokens.ts` for sizes, and the palette for colour
   (`src/ui/__tests__/noHardcodedHex.test.ts`). The one documented exception
   is the print palette in `RackQr`, `LabelsPdf` and `media/labels.ts`: a
   printed label has to look the same in both themes.

Screens also never render raw `SafeAreaView`: `AppHeader` owns the top inset,
`bottomClearance()` owns the bottom, and `src/ui/__tests__/safeAreaOwner.test.tsx`
renders the tree to prove both happen exactly once.

## Rules

- Native permissions: iOS `NSCameraUsageDescription` (kept), `NSMicrophoneUsageDescription` (voice notes), `NSPhotoLibraryUsageDescription` (catalog photos); no location key. Android `CAMERA`, `RECORD_AUDIO`, `READ_MEDIA_IMAGES`, minSdk 24.
- Screens never call RPCs directly. All writes go through store actions, which return `Promise<string | null>` (null = success).
- RPC error strings are UI copy; screens show them via `say()`/`setBanner()`.
- `stock` cells carry `onHand` (truth), `reserved` (OUT promises), `available` (onHand − reserved), `incoming` (unshelved IN lines). Never render a bare cell as a number — use `.onHand` / `.available`.

## Building

New native modules (camera picker, filesystem, audio, SVG/QR, view-shot, share):

```
npm install
cd ios && pod install && cd ..
```

Android `minSdkVersion` is 24 (`android/build.gradle`). iOS deployment target 15.5 unchanged; all pods build under Old Architecture (`RCT_NEW_ARCH_ENABLED = 0`).
