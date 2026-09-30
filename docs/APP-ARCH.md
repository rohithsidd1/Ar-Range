# AR Range — App Architecture (after Prompt 3)

## File map of `src/`

- `lib/supabase.ts` — the single Supabase client. Imported only by `lib/api.ts`, `lib/cloud.ts`, `store/AppStore.tsx`.
- `lib/cloud.ts` — reads + mappers. `loadGodown()` (full snapshot), `loadSheets()` (cheap poll: sheets + issues + requests + notifications + views, no user/rack/sku queries), `loadInventory()` (views + movements), `loadPeople()`. Row mappers shared with `api.ts`.
- `lib/api.ts` — writes. One camelCase wrapper per SPEC §18 RPC. Returns `{ok, data} | {ok, error}` with `friendlyError()`. Never imported by screens directly — only the store calls it.
- `lib/env.ts`, `lib/env.example.ts` — Supabase URL/anon key.
- `store/types.ts` — all shared types. `Permission` (20 keys), `RoleTemplate` + `ROLE_LABEL`, `Rack` (fill/QR), `Sku` (imagePath), `StockCell`/`StockMap` (keyed by rack code → sku code), `Sheet`/`SheetLine`/`SheetIssue`/`CatalogRequest`/`AppNotification`/`PickerStatus`, `ActionSheet` (UI overlay, ex-`Sheet`).
- `store/selectors.ts` — pure helpers: `sheetDerived`, `activeSheets`, `recentSheets`, `myDrafts`, `myActiveSheet`, `freePickers`, `openIssues`, `pendingRequests`, `isPickerOnly`, `availableOn`, `racksHolding`, `rackFillColor`, `qtyCell`, `incomingUnits`, `reservedUnits`.
- `store/AppStore.tsx` — React Context provider (`AppStoreProvider`, `useApp`). Owns all state, merges RPC results via `snap` + setters, then `refreshSheets()`.
- `store/useCloudRefresh.ts` — `useCloudRefresh(enabled, mode)` (focus + foreground + 20s interval) and `useLiveReload(enabled, mode)` (adds pull-to-reload + sync bit). `Screen live` keeps working; `mode="full"` only on Home.
- `store/persist.ts` — prefs + time labels.
- `navigation/types.ts` — `RootStackParamList`. Sheet routes: `StockIn`, `StockOut`, `Sheets`, `SheetDetail`, `PickerHome`, `Inbox`, `Notifications`, `RackQr`.
- `screens/` — one file per route. Shells (`Built in Prompt N`) for StockIn (5), StockOut (6), Sheets/SheetDetail (7), PickerHome (8), Inbox (9), RackQr (10), Notifications (11). Surviving v1 screens: Home, Racks, RackDetail, Find, FindScan, Catalog, Sku, History, MoveDetail, Settings, Users, UserDetail, CreateRack, CreateUser, CreateSku, EditGodown, EditRack, Login.
- `scan/` — camera source + hardware ingress (untouched). `theme/`, `ui/` — design system + `Screen` + `GlobalOverlays` (untouched except `Screen mode` prop and the `actionSheet` rename). `utils/` — `search.ts`, `haptics.ts` only.
- `types/images.d.ts` — image module declarations.

## Store public surface

State: `ready`, `godownName`, `meId`, `me`, `users`, `racks`, `skus`, `stock`, `movements`, `sheets`, `issues`, `requests`, `notifications`, `pickers`, `incomingUnits` (sum of incoming), `reservedUnits` (sum of reserved), `unreadCount` (unread notifications), `banner`, `actionSheet`, `toast`, `audit`, `lastUsedRack`, `cloudBusy`, `cloudSyncedAt`, `cloudError`.
Selectors: `can(p)` (my permission tick), `qty(rack, code)` → StockCell, `rackUnits(code)` (on-hand sum), `rackSkus(code)` (count with on-hand), `totalOf(skuCode)` (on-hand sum), `racksWith(skuCode)` (on-hand > 0), `skuByCode`, `skuByBar`, `sheetById(id)`, `linesFor(sheet)`, `derived(sheet)` → total/done/remaining lines, total units, first rack, `activeSheets()`, `recentSheets()`, `myDrafts()`, `myActiveSheet()` (picker's assigned/in_progress sheet), `freePickers()`, `openIssues()`, `pendingRequests()`, `isPickerOnly()`, `availableOn(rack, sku)`, `racksHolding(sku)` (available desc), `rackFillColor(level)` (green/orange/red), `liveSummary()`, `now()`.
Refresh: `refreshCloud()` (full snapshot), `refreshSheets()` (cheap poll).
Auth/admin: `login(email, password)`, `logout()`, `setGodownName(name)`, `addRack(code, zone, note)`, `updateRack(code, zone, note)`, `archiveRack(code)`, `addUser(name, email, password, template)`, `setUserActive(userId, active)`, `resetPassword(userId, password)`, `addSku({barcode, name, code, pack})`, `updateSku({id, name, pack})`, `applyTemplate(userId, template)`, `togglePerm(userId, key)`.
Sheet RPCs (each: local perm check → `api.ts` → merge row → `refreshSheets()` → `null` or error string, no toasts): `createSheet`, `addSheetLine`, `removeSheetLine`, `openSheet`, `assignSheet`, `reassignSheet`, `unassignSheet`, `cancelSheet`, `confirmReceipt`, `confirmLine`, `raiseIssue`, `resolveIssue`, `requestCatalogItem`, `approveCatalogRequest`, `rejectCatalogRequest`, `setRackFill`, `rotateRackQr`, `markNotificationsRead`, `registerDeviceToken`, `unregisterDeviceToken`.
UI: `say(text)` (toast), `setBanner(b)` (banner), `setActionSheet(s)` (overlay).

## Polling model

No Realtime. `useCloudRefresh(enabled, mode)` refreshes on screen focus, on app foreground, and every 20s while focused (cleared on blur). `mode='sheets'` calls `refreshSheets()` (default, every list screen); Home passes `mode='full'` via `<Screen live mode="full">` for `refreshCloud()`. Pull-to-reload on `Screen` uses the same mode.

## Rules

- Screens never import `supabase`. Only `lib/api.ts`, `lib/cloud.ts`, `store/AppStore.tsx` (auth + legacy table writes) may.
- Screens never call RPCs directly. All writes go through store actions, which return `Promise<string | null>` (null = success).
- RPC error strings are UI copy; screens show them via `say()`/`setBanner()`.
- `stock` cells carry `onHand` (truth), `reserved` (OUT promises), `available` (onHand − reserved), `incoming` (unshelved IN lines). Never render a bare cell as a number — use `.onHand` / `.available`.
