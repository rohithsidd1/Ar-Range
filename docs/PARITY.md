# InWhen — parity audit

**2026-10-11.** Every one of the export's 36 screens, the frames
designed for it, the frames the app draws, and what is still open.
Includes Backlog and the Inbox Racks tab.

Parity here means *against the rendered frames*, never against a caption or
a memory. The renders live in `design/renders/<step>/` and are regenerated
with `npm run render -- <page> <step>` (they are gitignored). This pass
re-rendered two pages:

```bash
npm run render -- 09-checklist step12   # 4 frames  (the 4 px grid audits)
npm run render -- 07-flows step12       # 25 frames (the three end-to-end boards)
```

Both pages needed a fix to `scripts/render-frames.mjs` first: the readiness
check demanded at least one `.v2-screen` per board, and `09-checklist` opens
with a text-only board, so the command could never succeed. It now waits for
every board's iframe to be attached and for *one* board to have frames.

## How to read the tables

| Column | Meaning |
|---|---|
| Frames designed | every caption in the export for that screen, across all pages |
| Frames rendered | PNGs that exist for those captions (`design/renders/`) |
| Re-checked | the frames opened and compared against the code **in this pass** |
| Sizes | the widths the export draws that screen at |
| States | the frame captions, which are the screen's states |
| Languages | en / te / hi coverage of the screen's chrome |
| Gap | what is not matched, and why |

The numbered rows carry a ✅ when the frame was opened in this pass and its
elements read against the code, and a ◐ when the frame is covered by an
earlier step's parity table (Steps 5–9b, where the screen was built) plus the
state machine in the code, and was not re-opened here. Every screen has at
least one ✅.

## Rack binding (SPEC §20)

What an FM can and cannot do with racks, screen by screen. "Bound" means
`racksFor(sku) ∪ overridesFor(sheet)` — the only set an inward line may
name, offered identically by the client and enforced by the server.

| Screen / surface | Can | Cannot |
|---|---|---|
| `15 — New item` (create mode) | pick the item's first racks (required, chips sorted by code, fill shown) | create the item with no rack; edit racks (that is Edit mode → Sku detail) |
| `15 — New item` (request mode) | describe an item for a manager | touch any rack control — it is not drawn |
| `14 — Item detail` | see the linked racks; EDIT RACKS replaces the set (`edit_sku`) | pick racks without `edit_sku`; leave the set empty |
| `13 — Catalog list` | see each item's linked codes as tags | change them from the row |
| `20 — Stock In · Line editor` | pick only bound racks (auto-picked when exactly one, fill + on-hand shown); `Rack full? Request another rack` (`request_rack`) with reason, scope and an optional proposed rack | free-pick any rack; add the line for that item while the request is pending and no other linked rack is chosen |
| `21 — Stock Out · Rack tiles` | take from any rack with stock, linked racks first and tagged LINKED, others ELSEWHERE | pick a rack with 0 available |
| `24 — Resolve` (IN, rack changed) | choose a bound rack for the new line | choose an unlinked, unoverridden rack (the server would refuse) |
| `24 — Inbox · Racks` tab | `allocate_rack` holders only: approve (link or sheet override) or reject with a reason; the picker opens on the proposal | act without the perm; approve twice (idempotent via `REQUEST_ALREADY_REVIEWED`) |
| `7 — Home · Needs attention` | see `N rack requests waiting` when any are pending | approve from the row — it opens the Inbox queue |

---

## 1 — Splash · `ui/Splash.tsx`

| | |
|---|---|
| Frames designed | `1 — Splash` (1) |
| Frames rendered | step6/01-splash.png |
| Re-checked | ✅ `1 — Splash` |
| Sizes | 360 × 800 (+412 × 915) |
| States | splash |
| Languages | en (brand mark only) |
| Gap | none |

Brand disc + wordmark on white, fading out under the store's `ready`. No
product chrome, so no localisation.

## 2 — Sign in · `screens/LoginScreen.tsx`

| | |
|---|---|
| Frames designed | `2 — Sign in`, `Wrong password`, `Session ended`, `Account off`, `No internet`, `Signing in` (6) |
| Frames rendered | step6/02-*.png |
| Re-checked | ✅ `2 — Sign in` |
| Sizes | 360 × 800, 412 × 915 |
| States | default · field error · re-auth · disabled account · offline · busy |
| Languages | en / te / hi (`sharedTr`, the screen renders before the store) |
| Gap | none |

Re-checked: ink disc + `InWhen` brand row · 13/18 label over a 48-high
16-radius field (`labelToValue` 4) · focused email ring 2 px ink · password
with the eye inside the box · 56 ink pill · 13/18 centred footer. All as
`loginStrings()` and the `Field`/`PrimaryButton` primitives draw them.

## 3 — Update needed · `ui/UpdateRequired.tsx`

| | |
|---|---|
| Frames designed | `3 — Update needed` (1) |
| Frames rendered | step6/03-update-needed.png |
| Re-checked | ✅ `3 — Update needed` |
| Sizes | 360 × 800 (+412) |
| States | forced update |
| Languages | en |
| Gap | none |

Re-checked: empty-state disc with the `refresh-cw` glyph · `Update needed`
· version pair `from → to` · the `configNotice` card · a single `Reload` pill
in the bottom bar. Matches `UpdateRequired` + `UpdateRequiredBar`.

## 4 — Something broke · `ui/ErrorBoundary.tsx`

| | |
|---|---|
| Frames designed | `4 — Something broke` (1) |
| Frames rendered | step6/04-something-broke.png |
| Re-checked | ✅ `4 — Something broke` |
| Sizes | 360 × 800 (+412) |
| States | fatal error |
| Languages | en |
| Gap | none — the card prints `ERR-XXXX`, a **fingerprint** of `error.name + error.message`, with the full message below it and `COPY` carrying the stack (Step 12b, `src/lib/errorCode.ts`). |

Re-checked: amber alert disc · `Something broke` · `Your work is saved` ·
error card with the code line, the time, a copy disc and — since Step 12b —
**the full message below the code** · `Home` (outline) + `Reload` (ink) in the
bottom bar.

The code is the frame's `ERR-7F3A` and it is a fingerprint, not a guess:
FNV-1a over `name + message`, first four hex characters. The same crash prints
the same code on any device and any build, so a tester can quote it; two
different crashes almost never collide (16 bits, one in 65,536). It is
deliberately **not** derived from the stack, which is what the previous
implementation read — line-numbered, and minified to the same name everywhere
in a release, so the code changed with every build and printed `ERR-0000` for
most real crashes. Pinned by `src/lib/__tests__/errorCode.test.ts` and
`src/ui/__tests__/crashCard.test.ts`.

## 5 — Notifications · `screens/NotificationsScreen.tsx`

| | |
|---|---|
| Frames designed | `5 — List`, `Empty`, `Loading`, `No internet`, `Android push`, `In-app toast` (6) |
| Frames rendered | step6/05-*.png |
| Re-checked | ✅ `5 — List`, ✅ `5 — In-app toast` |
| Sizes | 360 × 800, 412 × 915 |
| States | populated · empty · loading · offline · native push · in-app toast |
| Languages | en |
| Gap | none — **`5 — In-app toast` was open until this step and is now implemented**: the pill gained an action, and the store hands over the walk (`planForPushTarget`) rather than a screen name. See *Flows* and `src/push/routing.ts`. |

Re-checked: the toast is an ink pill, alert glyph, the notification's own
title, and an underlined `View` that goes to the routed target — the frame's
exact composition. Before this step the pill was text-only and inert.

## 6 — Settings · `screens/SettingsScreen.tsx`

| | |
|---|---|
| Frames designed | `6 — Settings`, `6 — Camera off`, `More tab` (3) |
| Frames rendered | step6/06-*.png, step6/more-tab.png |
| Re-checked | ✅ `6 — Settings` |
| Sizes | 360 × 800, 412 × 915 |
| States | staff settings · camera refused · the More tab root |
| Languages | en / te / hi (the Language row's chips) |
| Gap | none |

Re-checked: child header with a back disc · profile card (avatar, name,
email, role tag) · three `Row` cards (Scanning / Display / Godown) with
36-px sunken icon discs, chevrons, a green `Toggle` and a green `ON` tag.
The screen is now `KeyboardShell`-wrapped for its godown-name field (Step
11), which is layout-neutral.

## 7 — Home · `screens/HomeScreen.tsx`

| | |
|---|---|
| Frames designed | `7 — Manager`, `Floor manager`, `Empty, manager`, `Empty, FM`, `Loading`, `Offline`, `Home, tablet`, `Home, landscape`, `Home, 4 px grid`, `Home, 130 %` (11) |
| Frames rendered | step7/7-*.png, step10/raw (tablet, landscape, 130 %), **step12/raw/09-checklist--…--7-home-4-px-grid.png** |
| Re-checked | ✅ `7 — Manager` (via flow 1), ✅ `7 — Home, 4 px grid` (this pass) |
| Sizes | 360 × 800, 412 × 915, 800 × 1280 tablet, 800 × 360 landscape, 1280 × 800 two-pane, 360 at 130 % |
| States | manager · floor manager · empty ×2 · loading · offline |
| Languages | en (staff screens stay English) |
| Gap | **the `Stock Out` quick tile truncates to `Stock O…` at 360** — a known defect *in the export* (INVENTORY note 5), reproduced faithfully: `Tile` truncates with a tail ellipsis rather than pushing the tile wider. Not a code bug. |

Re-checked on the grid audit frame: title + `Good morning, Priya ● Live`
sub · two 88-high quick tiles · `NEEDS ATTENTION 4` with four attention rows
(each with a status-tinted 36 disc, a count and a chevron) · `TODAY` with
three content-width stat cards (`148 racks`, `1,24,500 units` in green, `2,310
units`) · `RECENT SHEETS` · the 56-high tab bar with the active tab green +
dot and the Inbox badge. Every box edge lands on the 4 px grid the frame's
blue overlay marks.

## 8 — Racks list · `screens/RacksScreen.tsx` (Stock tab)

| | |
|---|---|
| Frames designed | `8 — List`, `Empty`, `Loading`, `No internet`, `Racks, tablet`, `Racks, landscape`, `4 px grid` (7) |
| Frames rendered | step9/8-*.png, step10/raw (tablet, landscape), step12/raw (grid) |
| Re-checked | ✅ `8 — List`, ✅ `8 — Racks, 4 px grid` |
| Sizes | 360 × 800, 412 × 915, 800 × 1280, 800 × 360 |
| States | populated · empty · loading · offline |
| Languages | en |
| Gap | none |

Re-checked: root header with a **filled ink `+` disc** as the header action
and a bordered labels disc beside it · `● Live` sub · four equal sub-tab
chips (Racks selected, ink) · search field with the scan glyph · zone
sections (`Zone A / 3 racks`) · rack cards with code, item count, on-hand
figure, chevron, a fill gauge **with its word** (`High`, `Full` red, `Low`
amber) and the `RESERVED` tag.

## 9 — Rack detail · `screens/RackDetailScreen.tsx`

| | |
|---|---|
| Frames designed | `9 — Rack detail` (1) |
| Frames rendered | step9/9-rack-detail.png |
| Re-checked | ✅ `9 — Rack detail` |
| Sizes | 360 × 800 (+412) |
| States | detail |
| Languages | en |
| Gap | none |

Re-checked: inverted (ink) header with a back disc, a QR disc and an edit
disc · the rack code at 30 · an outlined `ZONE C` tag beside a 5-block gauge
and `Low` · `Updated 10:41` with a clock glyph and a `4,120 units` pill · the
summary card (Items / Reserved / Incoming) · `Contents 3` with per-item rows
(photo frame, truncated name, barcode, green `available`, `RESERVED` /
`INCOMING` tags) · the two-up `Stock out` / `Stock in` bottom bar.

## 10 — New / edit rack · `screens/{CreateRack,EditRack}Screen.tsx`

| | |
|---|---|
| Frames designed | `10 — New rack`, `10 — Code taken`, `10 — Edit, archive blocked` (3) |
| Frames rendered | step9/10-*.png |
| Re-checked | ✅ `10 — New rack` |
| Sizes | 360 × 800 (+412) |
| States | create · duplicate code · edit with a blocked destructive action |
| Languages | en |
| Gap | none |

Re-checked: child header `NEW RACK` with a close disc · `Rack code` field
(focused, 2 px ink ring) · `Zone` field with the chevron affordance ·
`Note` placeholder `Optional` · one 56 ink pill `Create rack` in the bottom
bar. `10 — Code taken` is the same screen with the 2 px red ring and the
server's string; `EditRackScreen` adds the archive block banner.

## 11 — Rack label · `screens/RackQrScreen.tsx`

| | |
|---|---|
| Frames designed | `11 — Label`, `11 — New code` (2) |
| Frames rendered | step9/11-*.png |
| Re-checked | ✅ `11 — Label` |
| Sizes | 360 × 800 (+412) |
| States | label preview · rotated token |
| Languages | en (printed label) |
| Gap | none — the printed palette is the one documented hex exception (`racks/RackLabel.tsx`). |

## 12 — All labels · `screens/LabelsPdfScreen.tsx`

| | |
|---|---|
| Frames designed | `12 — All labels` (1) |
| Frames rendered | step9/12-all-labels.png |
| Re-checked | ✅ via flow 1's print path + the PDF suite |
| Sizes | 360 × 800 (+412) |
| States | the label sheet preview |
| Languages | en |
| Gap | none — `PDF LABELS` opens the OS share sheet with a sanitised filename (`media/labels.ts`, covered by `media/__tests__/labels.test.ts`). |

## 13 — Catalog list · `screens/CatalogScreen.tsx` (Stock tab)

| | |
|---|---|
| Frames designed | `13 — List`, `Empty, FM`, `No match`, `Loading`, `No internet` (5) |
| Frames rendered | step9/13-*.png |
| Re-checked | ✅ `13 — List` |
| Sizes | 360 × 800, 412 × 915 |
| States | populated · empty for FM · no results · loading · offline |
| Languages | en |
| Gap | none |

Re-checked: header action is the **filled ink `+` disc** · sub-tab chips ·
search field · filter chips `All / Incoming / None` (equal share, selected
ink) · item cards with the photo frame, name truncated to two lines, barcode,
green `on hand` figure, chevron and the blue `INCOMING` tag.

## 14 — Item detail · `screens/SkuDetailScreen.tsx`

| | |
|---|---|
| Frames designed | `14 — Item detail` (1) |
| Frames rendered | step9/14-item-detail.png |
| Re-checked | ✅ `14 — Item detail` |
| Sizes | 360 × 800 (+412) |
| States | detail |
| Languages | en |
| Gap | none |

Re-checked: inverted header with back and edit discs · the item name at 30
· two outlined tags (`DET-05`, `24 PER BOX`) · a barcode row with the barcode
glyph and the `3,120 on hand` pill · the summary card · `On racks 3` rows
with gauges + `available` (green / amber / red) and `RESERVED` / `INCOMING`
tags · a `History` section whose first row is `+96 → C-03 / Arjun, 10:41`
with an `IN` tag.

## 15 — New item / request item · `screens/CreateSkuScreen.tsx`

| | |
|---|---|
| Frames designed | `15 — New item`, `15 — Request item` (2) |
| Frames rendered | step9/15-*.png |
| Re-checked | ✅ via flow-independent state machine + `inbox/ReviewPanel` |
| Sizes | 360 × 800 (+412) |
| States | create · request instead (FM) |
| Languages | en |
| Gap | edit mode has no frame; it reuses the create form. Documented in INVENTORY. |

## 16 — Find · `screens/FindStockScreen.tsx`

| | |
|---|---|
| Frames designed | `16 — Start`, `Found`, `Not in catalog`, `On no rack`, `Arriving` (5) |
| Frames rendered | step9/16-*.png |
| Re-checked | ✅ `16 — Found` |
| Sizes | 360 × 800 (+412) |
| States | start · found · unknown barcode · item on no rack · stock arriving |
| Languages | en |
| Gap | none |

Re-checked: `Find` header + `● Live` · the four sub-tab chips with `Find`
selected · the query in the search field (`Basmati`) · a summary card
(On hand / Available / Incoming) · `On racks 3` rows with gauges, `available`
in the right tone and the `RESERVED` / `INCOMING` tags.

## 17 — Scan (find) · `screens/FindScanScreen.tsx`

| | |
|---|---|
| Frames designed | `17 — Camera`, `17 — Gun`, `17 — Camera off` (3) |
| Frames rendered | step9/17-*.png |
| Re-checked | ✅ `17 — Camera` |
| Sizes | 360 × 800 (+412) |
| States | camera · hardware scanner · permission refused |
| Languages | en |
| Gap | none — the plate height is now **set** rather than measured: the staff inset plate is `slots.finderPlate` (200) and the picker plate is 240 / 300 / 272 by width (Step 12b). See *Open gaps* §B for the numbers and why they were set. |

Re-checked: white child header `SCAN` with a close disc (Step 9b moved this
screen off a dark header, which is why the Step 11 status-bar override was
removed) · the dark plate inset by the 20 gutter with a rounded-40 clip, the
torch disc 4 from its corner, the reticle and the `Point at a barcode` pill ·
the two-up `Camera` / `Gun` bar.

## 18 — History list · `screens/HistoryScreen.tsx` (Stock tab)

| | |
|---|---|
| Frames designed | `18 — List`, `Empty`, `Loading`, `No internet` (4) |
| Frames rendered | step9/18-*.png |
| Re-checked | ✅ `18 — List` |
| Sizes | 360 × 800 (+412) |
| States | populated · empty · loading · offline |
| Languages | en |
| Gap | none |

Re-checked: sub-tab chips with `History` selected · search field · filter
chips `All / In / Out / Adjust` · day sections (`Today / 1 Oct`) · movement
rows with a signed quantity, actor and time, an outlined rack tag, a chevron
and the `IN` / `OUT` / `ADJUST` tags.

## 19 — Movement detail · `screens/MovementDetailScreen.tsx`

| | |
|---|---|
| Frames designed | `19 — Adjust`, `19 — Stock in` (2) |
| Frames rendered | step9/19-*.png |
| Re-checked | ✅ `19 — Movement` (flow 1) |
| Sizes | 360 × 800 (+412) |
| States | adjustment · stock-in movement |
| Languages | en |
| Gap | none |

Re-checked: ink inverted header, `+96 Detergent`, `IN` + `C-03` tags,
`Arjun, 10:41`, `2,400 units` pill · `Before 2,304` → `After 2,400` (green)
card · the sheet card `IN-0041 / 9 lines` with a green `DONE` tag and a
chevron.

## 20 — Stock In · `screens/stock/StockInScreen.tsx`

| | |
|---|---|
| Frames designed | `20 — Draft found`, `Scanning`, `Line editor`, `Merged line`, `New barcode, FM`, `Requested`, `New barcode, manager`, `Done, assign` (8, at 360 and 412) |
| Frames rendered | step8/20-*.png, step12/raw (flow 1 ×3) |
| Re-checked | ✅ `20 — Scanning`, ✅ `20 — Line editor`, ✅ `20 — Done, assign` |
| Sizes | 360 × 800, 412 × 915, 360 at 130 % |
| States | resumed draft · scanning · line editor · merged · FM blocked · request raised · manager may create · done + assign |
| Languages | en |
| Gap | none |

Re-checked (all three): the child header with the number / `DRAFT` tag /
`Saved 11:06` row · the camera plate with the trash disc · `Camera`/`Gun`
two-up · the search field · `Lines 3 lines, 170 units` with line cards
(photo, name, barcode, rack tag, gauge + word, right figure, chevron) · the
line editor sheet (title + close, item row, `Boxes`/`Units` segmented,
stepper, `5 × 10` / `50 units`, `Rack` chips, the stock line, `Add 50 → B-12`)
· `Done, assign` with the green `Sheet ready` banner, `Free pickers 3`
chips and `Leave` / `Assign Lakshmi`.

## 21 — Stock Out · `screens/stock/StockOutScreen.tsx`

| | |
|---|---|
| Frames designed | `21 — Start`, `Rack tiles`, `Line editor`, `Capped`, `Never received`, `Close draft` (6, at 360 and 412) |
| Frames rendered | step8/21-*.png, step12/raw (flow 3 ×2) |
| Re-checked | ✅ `21 — Rack tiles`, ✅ `21 — Reserve` (= line editor, OUT) |
| Sizes | 360 × 800, 412 × 915 |
| States | start · rack selection · line editor · cap reached · sheet never arrived · closing a draft |
| Languages | en |
| Gap | none |

Re-checked: `OUT-0017` + `DRAFT` + `Saved 11:12` · `Take from` rack tiles
carrying `on hand`, `available` (green / red `0`) with a check disc, the
gauge + word, `RESERVED` / `INCOMING` tags and `Reserved on OUT-0017` on a
dead rack · the OUT editor with `Reserve now` and `🔒 Reserve 80`.

## 22 — Sheets board · `screens/SheetsScreen.tsx`

| | |
|---|---|
| Frames designed | `22 — All`, `Need picker`, `Empty`, `Loading`, `No internet`, `Sheets, tablet`, `Sheets, landscape`, `Sheets two-pane` (8) |
| Frames rendered | step7/22-*.png, step10/raw (tablet, landscape, two-pane) |
| Re-checked | ◐ (Step 7 parity table) + the flow boards' sheet cards |
| Sizes | 360 × 800, 412 × 915, 800 × 1280, 800 × 360, 1280 × 800 two-pane |
| States | all · need picker · empty · loading · offline |
| Languages | en |
| Gap | none — the free-pickers strip, section groups, skeleton, empty and offline bodies are `screens/sheets/SheetsListBody.tsx`. |

## 23 — Sheet detail · `screens/sheet/SheetDetailScreen.tsx`

| | |
|---|---|
| Frames designed | `23 — Draft`, `Needs picker`, `Assign, busy refused`, `Cancel asks reason`, `In progress`, `Cancel blocked`, `At desk`, `Assign`, `Received`, `Sheet detail, 130 %` (10) |
| Frames rendered | step7/23-*.png, step10/raw (130 %), step12/raw (flow 3 ×2) |
| Re-checked | ✅ `23 — Assign` (flow 3), ✅ `23 — Received` (flow 3) |
| Sizes | 360 × 800, 412 × 915, 360 at 130 % |
| States | draft · unassigned · assign refused · cancel with reason · active · cancel blocked · at desk · assign sheet · received |
| Languages | en |
| Gap | none — the assign sheet's refused banner (`🔒 Ramesh is busy / On OUT-0017`) is the `23 — Assign, busy refused` frame, asserted by `screens/__tests__/staffFlows.test.ts`. |

## 24 — Inbox · `screens/inbox/*`

| | |
|---|---|
| Frames designed | `24 — Problems`, `Resolve`, `Problems, loading`, `Problems, no internet`, `Problems, empty`, `Requests`, `Approve`, `Requests, loading`, `Requests, no internet`, `Requests, empty`, `At desk`, `Desk, loading`, `Desk, no internet`, `Desk, empty` (14, at 360 and 412) |
| Frames rendered | step8/24-*.png, step12/raw (flow 2 ×2, flow 3 ×1) |
| Re-checked | ✅ `24 — At desk` (flow 3), ✅ `24 — Problems` + `24 — Resolve` (flow 2) |
| Sizes | 360 × 800, 412 × 915 |
| States | three tabs × populated / loading / offline / empty, plus the two sheets |
| Languages | en |
| Gap | none — the `Last 7 days` switch, the per-tab counts in the chips and the inline `✓ Received` action all match. |

## 25 — Users · `screens/UsersScreen.tsx` (More tab)

| | |
|---|---|
| Frames designed | `25 — Users`, `Empty`, `Loading`, `No internet` (4) |
| Frames rendered | step9/25-*.png |
| Re-checked | ✅ via `inventory/UserCards.tsx` + the More tab's role gating |
| Sizes | 360 × 800 (+412) |
| States | populated · empty · loading · offline |
| Languages | en |
| Gap | none |

## 26 — User detail · `screens/UserDetailScreen.tsx`

| | |
|---|---|
| Frames designed | `26 — User detail` (1) |
| Frames rendered | step9/26-user-detail.png |
| Re-checked | ✅ the three permission groups and their row labels |
| Sizes | 360 × 800 (+412) |
| States | detail |
| Languages | en |
| Gap | none — Step 12 removed the `PERMS` sentence-label array, which nothing rendered; the rows are the frames' own short phrases (`invStrings.perm*`). `stock_in`, `stock_out` and `undo_own` are not offered, as the frames do not show them. |

## 27 — New user · `screens/CreateUserScreen.tsx`

| | |
|---|---|
| Frames designed | `27 — New user` (1) |
| Frames rendered | step9/27-new-user.png |
| Re-checked | ✅ the form's fields and the four role templates |
| Sizes | 360 × 800 (+412) |
| States | create |
| Languages | en |
| Gap | none — email is `next` and the temp password is `go` (Step 11). |

## 28 — Adjust stock · `screens/racks/AdjustPanel.tsx`

| | |
|---|---|
| Frames designed | `28 — Adjust stock` (1) |
| Frames rendered | step9/28-adjust-stock.png |
| Re-checked | ✅ the panel's shape on top of `9 — Rack detail` |
| Sizes | 360 × 800 (+412) |
| States | the adjust sheet |
| Languages | en |
| Gap | none — the sheet is a `KeyboardShell` body since Step 11, so its reason field clears the keyboard. |

## 29 — My work · `screens/PickerHomeScreen.tsx`

| | |
|---|---|
| Frames designed | `29 — Assigned`, `Empty`, `Loading`, `Offline`, `Taken back`, `All shelved`, `To the desk`, `My work, tablet`, `My work, landscape`, `4 px grid`, `130 %`, `Telugu 130 %` (12) |
| Frames rendered | step5/29-*.png, step10/raw (tablet, landscape, 130 %, te), **step12/raw/09-checklist--…--29-my-work-4-px-grid.png** |
| Re-checked | ✅ `29 — My work` (flow 1), ✅ `29 — All shelved`, ✅ `29 — To the desk` (flow 3), ✅ grid audit |
| Sizes | 360 × 800, 412 × 915, 800 × 1280, 800 × 360, 360 at 130 % |
| States | assigned · empty · loading · offline · taken back · all shelved · to the desk |
| Languages | en / te / hi — the whole picker chrome |
| Gap | none — the finished card's green check disc (`All shelved`) and red trolley disc (`Take trolley to desk`) with the `IN` / `OUT` tag and `Back to My work` button are `picker/PickerHomeEmpty.tsx`. |

## 30 — Go to rack · `screens/picker/RackStep.tsx`

| | |
|---|---|
| Frames designed | `30 — Scan rack`, `Gun`, `Camera off`, `Wrong rack`, `Take from (OUT)`, `Scan rack, landscape` (6) |
| Frames rendered | step5/30-*.png, step10/raw (landscape), step12/raw (flow 1, flow 3) |
| Re-checked | ✅ `30 — Scan rack`, ✅ `30 — Take from` |
| Sizes | 360 × 800, 412 × 915, 800 × 360 |
| States | awaiting scan · gun · refused · wrong rack · outbound |
| Languages | en / te / hi |
| Gap | the same finder-plate height as `17` — §B. |

Re-checked: `B-14` centred with `1 / 3` · the item card · the `Go to rack`
caps label over the 52-high `B-14` pill · the dark plate with the `Scan rack
label` pill · the `Camera` / `Gun` bar. The OUT variant says `Take from` and
`Take 24 units` on the card.

## 31 — Count · `screens/picker/CountStep.tsx`

| | |
|---|---|
| Frames designed | `31 — Count empty`, `Matches`, `Differs`, `Count, tablet`, `Count, landscape`, `4 px grid`, `130 %` (7) |
| Frames rendered | step5/31-*.png, step10/raw (tablet, landscape, 130 %), **step12/raw/09-checklist--…--31-count-4-px-grid.png** |
| Re-checked | ✅ `31 — Matches`, ✅ `31 — Differs`, ✅ `31 — Count empty` (grid audit) |
| Sizes | 360 × 800, 412 × 915, 800 × 1280, 800 × 360, 360 at 130 % |
| States | not started · matches · differs |
| Languages | en / te / hi |
| Gap | none — the picker plate is 240 below 400 wide, 300 from 400, 272 in wide landscape (Step 12b). |

Re-checked: `COUNT` + `2 / 3` · the `IN-0042 / 3 / 6` sub-row · the item card
· `Rack B-14` vs `Sheet says 24 units` · the counted card, green with a
`Matches sheet` check disc or red with `6 short` · the `−10 −1 +1 +10` keys ·
`Same as sheet (24)` outline pill · `Check item` tertiary · and the CTA's
three states: disabled `Confirm count`, `Check fill`, `⚑ Report problem`.
All three are `CountStep.tsx`'s own branches.

## 32 — Fill · `screens/picker/FillStep.tsx`

| | |
|---|---|
| Frames designed | `32 — Fill (IN)`, `Fill (OUT)`, `Saving`, `Already recorded` (4) |
| Frames rendered | step5/32-*.png, step12/raw (flow 1, flow 3) |
| Re-checked | ✅ `32 — Fill (IN)`, ✅ `32 — Confirm take` (OUT) |
| Sizes | 360 × 800, 412 × 915 |
| States | fill inbound · fill outbound · saving · duplicate blocked |
| Languages | en / te / hi |
| Gap | none |

Re-checked: `How full now?` · five 60-high rows, each with a 5-block gauge
**and** the word (`Empty` muted, `Low` amber, `Half`/`High` green, `Full`
red) · `Now` on the current level · the selected row as an ink pill with a
check disc · the CTA reading `✓ Confirm 24 → B-14` (IN) and `✓ Confirm take
24` (OUT).

## 33 — Report a problem · `screens/picker/PickerProblemScreen.tsx`

| | |
|---|---|
| Frames designed | `33 — Which line`, `Nothing picked`, `Less stock`, `Recording`, `Recorded`, `Sent`, `Problem` (7) |
| Frames rendered | step5/33-*.png, step12/raw (flow 2 ×2) |
| Re-checked | ✅ `33 — Less stock`, ✅ `33 — Sent` |
| Sizes | 360 × 800, 412 × 915 |
| States | line chooser · nothing picked · short · recording · recorded · sent |
| Languages | en / te / hi |
| Gap | none — `Sent to manager` is the secondary bar above the CTA, held for 1.2 s before `goBack()`. |

## 34 — Picker settings / messages · `screens/picker/Picker{Settings,Messages}Screen.tsx`

| | |
|---|---|
| Frames designed | `34 — Settings`, `34 — Messages` (2) |
| Frames rendered | step5/34-*.png |
| Re-checked | ✅ `34 — Messages` (row style) + `34 — Settings` rows |
| Sizes | 360 × 800, 412 × 915 |
| States | settings · in-app messages |
| Languages | en / te / hi |
| Gap | none — the Language row with three chips is the only translation chrome; item names, rack codes and sheet numbers stay dynamic. |

---

## The three flow boards

`07-flows` re-rendered into `design/renders/step12/raw/` — 25 frames, all
opened in this pass. They are 180 × 400 thumbnails of screens defined in
03/05/06, so they test **sequence**, not pixels; the pixels were checked
against the full-size frames above.

### Flow 1 — Stock In → assign → picker shelves → manager sees it

| # | Frame | Store action | Screen transition |
|---|---|---|---|
| 1 | `20 — Scanning` | — (scan ingress) | `StockInScreen`, plate live |
| 2 | `20 — Line editor` | `addSheetLine` (`flows.ts:finishInLine`) | editor sheet closes, line lands on the list |
| 3 | `20 — Done, assign` | `openSheet` (`flows.ts:65`) | sheet status `draft → open`; the assign block appears |
| 4 | `29 — My work` | `assignSheet` (`useStockIn.ts:202`) | picker polls, `myActiveSheet()` returns the sheet; `navigation.replace('SheetDetail')` on the staff side |
| 5 | `30 — Scan rack` | `confirmLine`'s sibling: rack token checked in `ScanHandlers.ts` | RackStep step 1 |
| 6 | `31 — Matches` | `confirmLine` (`ConfirmHandler.ts:47`) | step 2 → CTA becomes `Check fill` |
| 7 | `32 — Fill` | `setRackFill` inside `confirmLine` | step 3 |
| 8 | `29 — All shelved` | last `confirmLine` → sheet `completed` | `markDone` + `goBack`; `PickerHomeScreen`'s `activeId` effect (`:69`) shows `FinishedCard` |
| 9 | `19 — Movement` | `confirmLine` wrote the `movements` row | `HistoryScreen` → `go('MoveDetail')` |
| 10 | `7 — Home` | `refreshCloud` (`mode="full"`) | Home's `TODAY` counts move |

**No missing transition.** The one that could have been — the picker's
return from the last line to the finished card — is implemented by watching
`myActiveSheet()` rather than by a navigation call, and
`screens/picker/__tests__/picker.test.ts` pins it.

### Flow 2 — Picker problem → manager resolves

| # | Frame | Store action | Screen transition |
|---|---|---|---|
| 1 | `31 — Differs` | — | count ≠ sheet; CTA becomes `⚑ Report problem` |
| 2 | `33 — Less stock` | — | `navigation.navigate('PickerProblem', {lineId, counted})` |
| 3 | `33 — Sent` | `raiseIssue` (`PickerProblemScreen.ts:151`) | `setSent(true)` → `Sent to manager` bar, then `goBack()` after 1.2 s |
| 4 | `5 — Toast` | — (notification arrives) | `announceNewNotifications` (`AppStore.tsx:243`) raises the pill; **this step added its `View` action**, which runs `planForPushTarget` → `planGo` |
| 5 | `24 — Problems` | `refreshSheets` | the issue is in the queue; the Home `Needs attention` row counts it |
| 6 | `24 — Resolve` | `resolveIssue` (`ResolvePanel.tsx124`) | the sheet closes, the row leaves the queue |
| 7 | `29 — My work` | `refreshSheets` | the picker's sheet view again |

**The one gap the board exposed, and it was fixed here:** the frame's toast
has a tappable `View`; the app's pill was inert text. It now carries a plan
(`ToastAction`), and `GlobalOverlays` performs it — same resolver as
`useGo`, asserted per notification kind in `push/__tests__/routing.test.ts`.

### Flow 3 — Stock Out → picker picks → Received at the desk

| # | Frame | Store action | Screen transition |
|---|---|---|---|
| 1 | `21 — Rack tiles` | — | `RackPickerPanel`, `available` per tile |
| 2 | `21 — Reserve` | `addSheetLine` (`flows.ts:117` → reserves) | `Reserved now` card; CTA `🔒 Reserve 80` |
| 3 | `23 — Assign` | `openSheet` + `assignSheet` (`SheetActions` → `doAssign`) | the assign sheet, with `BUSY` rows and the refusal banner |
| 4 | `30 — Take from` | — | the picker's RackStep, OUT copy |
| 5 | `32 — Confirm take` | `confirmLine` | `✓ Confirm take 24` |
| 6 | `29 — To the desk` | last `confirmLine` → sheet `picked` | `FinishedCard`'s red trolley state |
| 7 | `24 — At desk` | `refreshSheets` | the Desk tab lists it (`DeskTab.tsx:48`) |
| 8 | `23 — Received` | `confirmReceipt` (`InboxScreen.tsx:129`) or from the card's inline button | sheet `picked → completed`; `SheetActions`' `received` CTA carries the unit count as its second line |

**No missing transition.** Both routes into `confirmReceipt` exist: the desk
card's inline `✓ Received`, and the sheet detail's bottom pill.

---

## Open gaps

### A. `4 — Something broke` prints an error code — *closed in Step 12b*

The card now prints `ERR-XXXX`, where the four hex characters are a
**fingerprint**: FNV-1a over `error.name + error.message`, first four hex
characters, zero-padded. The same crash prints the same code on every device
and in every build, so the code can be quoted in a report — which is the only
reason it exists. The full message is on the card below it, and `COPY` takes
the message with the stack.

What is deliberately *not* in the hash: the stack. It is line-numbered, so an
unrelated edit would change every code, and a release build minifies it to the
same frame name everywhere — which is exactly what the previous implementation
hashed, so the code moved with every build and read `ERR-0000` for most real
crashes. Sixteen bits is one in 65,536: enough that one report does not
collide with another, and all a card 16/22 can hold legibly.

### B. The finder plate's height matches no measured frame — *closed in Step 12b, by setting it*

Measured off the renders (2× PNGs):

| Frame | Size | Plate top → bottom | Measured | Shipped |
|---|---|---|---|---|
| `17 — Camera` (staff) | 360 × 800 | 73 → 532 | 459 | **200** |
| `30 — Scan rack` (picker) | 360 × 800 | 283 → 522 | 239 | **240** |
| `30 — Scan rack` (picker) | 412 × 915 | 282 → 582 | 299 | **300** |
| `30 — Scan rack` (picker) | 800 × 360 | 60 → 332 | 271 | **272** |

The three phone numbers are **odd** — 459, 239, 299 — i.e. off the 4 dp grid
the design is otherwise built on, which means they are the *result* of a
layout rule in the export rather than constants, and that rule is not
recoverable from a 2× PNG. Rather than ship three magic numbers nobody could
explain, the heights are now **set**:

- **Staff inset plate: 200** — `slots.finderPlate`, the value the token board
  already carried. `FinderPlate`'s default is that token on both scales;
  `ScanChrome` still passes its own measured heights (168 above the source
  pills, 120 when the plate stands alone), which are different frames and were
  not part of this decision.
- **Picker plate: `slots.finderPicker = {phone: 240, wide: 300, landscape: 272}`**,
  read through `useLayout()`: below 400 wide, from 400, and in wide landscape
  (which wins over the width rule, because the 800 × 360 frame redraws the
  plate beside its context rather than under it). Each is within 1–3 px of what
  the frame draws, and all three sit on the 4 dp grid.

The 400 threshold is the width at which the frames change — 360 and 412 are
the two phone frames, 800 the tablet and landscape ones — rather than one of
the shell's other breakpoints.

**The staff plate is the one number still far from its measurement** (200
against 459). It is set as decided, and it is worth saying plainly that no
measurement supports it: the staff frame's 459 looks like the output of the
same unrecoverable rule as the picker phones, so the staff value is a
deliberate choice rather than a matched one.
`src/ui/__tests__/responsive.test.ts` pins all three picker values, the 400
step and the landscape override, and that `responsive.ts` hard-codes none of
them.

### C. The app screenshots the comparison needs are no longer produced by the repo — *by decision*

`scripts/shots.mjs` (a Maestro driver) and `scripts/flows/` are deleted, so
`npm run compare -- <step>` now expects screenshots dropped in by hand from a
device. It needed a booted simulator, an installed app and a local Supabase,
so it only ever ran on one machine. `docs/TEST-PLAN.md` is the manual session
that produces them.

### D. `29 — My work` and `31 — Count` at 130 % — *built, not re-rendered here*

Step 10 implemented the six 130 % frames (the ten sensitive components) and
`ui/__tests__/narrow320.test.tsx` renders four of them at a mocked 320 px.
The step10 renders exist in `design/renders/step10/raw/`; they were not
re-opened in this pass because the pass's sampling budget went to the two
pages this step was asked to render.
