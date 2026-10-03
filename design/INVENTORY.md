# Design inventory — Claude Design Round 5 exports

**Source of truth for the UI: `design/pages/`.** These nine HTML files are the
Round 5 exports. Everything under `docs/DESIGN.md` and `src/theme/` is derived
from them and must not be hand-tuned.

How these files work: each is a self-contained "bundler" export. The outer
document is a shell that unpacks an inlined payload and mounts it as a set of
`<iframe>` boards — one `<section class="board">` per board, each `<h2>` the
board title, each `<iframe>` a board that contains many individual screens as
`div.v2-screen`. Screen captions (`"29 — Assigned"`, `"360 × 800"`) sit outside
the `.v2-screen` but inside the iframe.

Frames below were extracted by rendering every file in headless Chromium
(Playwright 1.63) and reading both the caption text and the computed geometry of
each `.v2-screen`. Sizes are the rendered `getBoundingClientRect()` values.

## Screen numbering

The export numbers screens `1`–`34` and numbers them consistently across files.
This map is used by every table below.

| # | Screen | Group |
|---|--------|-------|
| 1 | Splash | shared |
| 2 | Sign in | shared |
| 3 | Update needed | shared |
| 4 | Something broke | shared |
| 5 | Notifications | shared |
| 6 | Settings | shared |
| 7 | Home | staff |
| 8 | Racks list | staff |
| 9 | Rack detail | staff |
| 10 | New / edit rack | staff |
| 11 | Rack label | staff |
| 12 | All labels | staff |
| 13 | Catalog list | staff |
| 14 | Item detail | staff |
| 15 | New item / request item | staff |
| 16 | Find | staff |
| 17 | Scan (find) | staff |
| 18 | History list | staff |
| 19 | Adjust stock / movement detail | staff |
| 20 | Stock In | staff |
| 21 | Stock Out | staff |
| 22 | Sheets board | staff |
| 23 | Sheet detail | staff |
| 24 | Inbox (problems / requests / desk) | staff |
| 25 | Users | staff |
| 26 | User detail | staff |
| 27 | New user | staff |
| 28 | Adjust stock | staff |
| 29 | My work | picker |
| 30 | Go to rack | picker |
| 31 | Count | picker |
| 32 | Fill | picker |
| 33 | Report a problem | picker |
| 34 | Picker settings / messages | picker |

---

## 01-references.html

Boards: **References and direction** (2840-wide reference board, no
`.v2-screen` — a moodboard/scale comparison sheet), **Four screens at the Round
5 scale** (4 frames).

| Board | Frame | Size | States |
|---|---|---|---|
| Four screens at the Round 5 scale | `29 — My work` | 412 × 915 | assigned |
| Four screens at the Round 5 scale | `31 — Count` | 412 × 915 | populated |
| Four screens at the Round 5 scale | `7 — Home` | 412 × 915 | manager, populated |
| Four screens at the Round 5 scale | `20 — Stock In` | 412 × 915 | line editor |

This file is the visual-direction anchor: the four screens the round was tuned
against, plus the reference board showing the scale/contrast target.

---

## 02-system.html

Boards: **Tokens** (2840 × 4580), **Components and states** (2300 × 3422),
**Slots and alignment** (2100 × 794), **Tokens JSON** (2300 × 3942). None of
these use `.v2-screen` — they are specification boards, not phone frames.

| Board | Contents |
|---|---|
| Tokens | Colour, type and spacing specimens |
| Components and states | Every component in every state |
| Slots and alignment | Slot heights, baseline alignment |
| Tokens JSON | The designer's own `ar-range-tokens-v2.json`, rendered as text |

**Note.** The "Tokens JSON" board contains a complete, machine-readable token
spec authored by the designer. It parses cleanly and is reproduced into
`design/tokens/ar-range-tokens.json`. Where it and the rendered frames agree,
they agree exactly — see the "Cross-check" table in that file.

---

## 03-picker.html — screens 29–34

Boards: My work · My work at 412 × 915 · Confirm a line · Confirm a line at
412 × 915 · Problem, settings, messages · Problem, settings, messages at
412 × 915 · My work and Count on tablet and landscape.

| Board | Frame | Size | States |
|---|---|---|---|
| My work | `29 — Assigned` | 360 × 800 | assigned, in progress |
| My work | `29 — Empty` | 360 × 800 | empty |
| My work | `29 — Loading` | 360 × 800 | loading (skeleton) |
| My work | `29 — Offline` | 360 × 800 | offline + retry |
| My work | `29 — Taken back` | 360 × 800 | sheet taken back |
| My work | `29 — All shelved` | 360 × 800 | done |
| My work | `29 — To the desk` | 360 × 800 | out-bound to desk |
| My work at 412 × 915 | all seven above | 412 × 915 | as above |
| Confirm a line | `30 — Scan rack` | 360 × 800 | awaiting scan |
| Confirm a line | `30 — Gun` | 360 × 800 | hardware scanner |
| Confirm a line | `30 — Camera off` | 360 × 800 | permission denied |
| Confirm a line | `30 — Wrong rack` | 360 × 800 | mismatch error |
| Confirm a line | `30 — Take from (OUT)` | 360 × 800 | outbound variant |
| Confirm a line | `31 — Count empty` | 360 × 800 | count not started |
| Confirm a line | `31 — Matches` | 360 × 800 | match, green |
| Confirm a line | `31 — Differs` | 360 × 800 | differs, red |
| Confirm a line | `32 — Fill (IN)` | 360 × 800 | fill inbound |
| Confirm a line | `32 — Fill (OUT)` | 360 × 800 | fill outbound |
| Confirm a line | `32 — Saving` | 360 × 800 | saving |
| Confirm a line | `32 — Already recorded` | 360 × 800 | duplicate blocked |
| Confirm a line at 412 × 915 | all twelve above | 412 × 915 | as above |
| Problem, settings, messages | `33 — Which line` | 360 × 800 | line chooser |
| Problem, settings, messages | `33 — Nothing picked` | 360 × 800 | zero picked, blocked |
| Problem, settings, messages | `33 — Less stock` | 360 × 800 | short |
| Problem, settings, messages | `33 — Recording` | 360 × 800 | recording voice note |
| Problem, settings, messages | `33 — Recorded` | 360 × 800 | note captured |
| Problem, settings, messages | `33 — Sent` | 360 × 800 | sent, confirmation |
| Problem, settings, messages | `34 — Settings` | 360 × 800 | picker settings |
| Problem, settings, messages | `34 — Messages` | 360 × 800 | in-app messages |
| Problem, settings, messages at 412 × 915 | all eight above | 412 × 915 | as above |
| My work and Count on tablet and landscape | `29 — My work, tablet` | 800 × 1280 | tablet |
| My work and Count on tablet and landscape | `29 — My work, landscape` | 800 × 360 | landscape |
| My work and Count on tablet and landscape | `31 — Count, tablet` | 800 × 1280 | tablet |
| My work and Count on tablet and landscape | `31 — Count, landscape` | 800 × 360 | landscape |

---

## 04-shared.html — screens 1–6 + More

Boards: Splash, sign in, update, error · …at 412 × 915 · Notifications,
settings, More · …at 412 × 915.

| Board | Frame | Size | States |
|---|---|---|---|
| Splash, sign in, update, error | `1 — Splash` | 360 × 800 | splash |
| Splash, sign in, update, error | `2 — Sign in` | 360 × 800 | default |
| Splash, sign in, update, error | `2 — Wrong password` | 360 × 800 | field error |
| Splash, sign in, update, error | `2 — Session ended` | 360 × 800 | re-auth |
| Splash, sign in, update, error | `2 — Account off` | 360 × 800 | disabled account |
| Splash, sign in, update, error | `2 — No internet` | 360 × 800 | offline |
| Splash, sign in, update, error | `2 — Signing in` | 360 × 800 | busy |
| Splash, sign in, update, error | `3 — Update needed` | 360 × 800 | forced update |
| Splash, sign in, update, error | `4 — Something broke` | 360 × 800 | fatal error |
| …at 412 × 915 | all nine above | 412 × 915 | as above |
| Notifications, settings, More | `5 — List` | 360 × 800 | populated |
| Notifications, settings, More | `5 — Empty` | 360 × 800 | empty |
| Notifications, settings, More | `5 — Loading` | 360 × 800 | loading |
| Notifications, settings, More | `5 — No internet` | 360 × 800 | offline |
| Notifications, settings, More | `5 — Android push` | 360 × 800 | native push |
| Notifications, settings, More | `5 — In-app toast` | 360 × 800 | in-app toast |
| Notifications, settings, More | `6 — Settings` | 360 × 800 | staff settings |
| Notifications, settings, More | `6 — Camera off` | 360 × 800 | permission denied |
| Notifications, settings, More | `More tab` | 360 × 800 | more tab root |
| …at 412 × 915 | all nine above | 412 × 915 | as above |

---

## 05-staff-sheets-stock.html — screens 7, 20–24

Boards: Home · Home at 412 × 915 · Sheets board and sheet detail · …at
412 × 915 · Stock In · Stock In at 412 × 915 · Stock Out · Stock Out at
412 × 915 · Inbox · Inbox at 412 × 915 · Home and Sheets on tablet and
landscape.

| Board | Frame | Size | States |
|---|---|---|---|
| Home | `7 — Manager` | 360 × 800 | manager, populated |
| Home | `7 — Floor manager` | 360 × 800 | FM role |
| Home | `7 — Empty, manager` | 360 × 800 | empty |
| Home | `7 — Empty, FM` | 360 × 800 | empty |
| Home | `7 — Loading` | 360 × 800 | loading |
| Home | `7 — Offline` | 360 × 800 | offline |
| Home at 412 × 915 | all six above | 412 × 915 | as above |
| Sheets board and sheet detail | `22 — All` | 360 × 800 | all sheets |
| Sheets board and sheet detail | `22 — Need picker` | 360 × 800 | filtered |
| Sheets board and sheet detail | `22 — Empty` | 360 × 800 | empty |
| Sheets board and sheet detail | `22 — Loading` | 360 × 800 | loading |
| Sheets board and sheet detail | `22 — No internet` | 360 × 800 | offline |
| Sheets board and sheet detail | `23 — Draft` | 360 × 800 | draft |
| Sheets board and sheet detail | `23 — Needs picker` | 360 × 800 | unassigned |
| Sheets board and sheet detail | `23 — Assign, busy refused` | 360 × 800 | conflict refused |
| Sheets board and sheet detail | `23 — Cancel asks reason` | 360 × 800 | cancel w/ reason |
| Sheets board and sheet detail | `23 — In progress` | 360 × 800 | active |
| Sheets board and sheet detail | `23 — Cancel blocked` | 360 × 800 | destructive blocked |
| Sheets board and sheet detail | `23 — At desk` | 360 × 800 | arrived at desk |
| Sheets board and sheet detail at 412 × 915 | all twelve above | 412 × 915 | as above |
| Stock In | `20 — Draft found` | 360 × 800 | resumed draft |
| Stock In | `20 — Scanning` | 360 × 800 | scan in progress |
| Stock In | `20 — Line editor` | 360 × 800 | line editing |
| Stock In | `20 — Merged line` | 360 × 800 | merged into existing |
| Stock In | `20 — New barcode, FM` | 360 × 800 | FM blocked |
| Stock In | `20 — Requested` | 360 × 800 | item request raised |
| Stock In | `20 — New barcode, manager` | 360 × 800 | manager may create |
| Stock In | `20 — Done, assign` | 360 × 800 | done, assign picker |
| Stock In at 412 × 915 | all eight above | 412 × 915 | as above |
| Stock Out | `21 — Start` | 360 × 800 | start |
| Stock Out | `21 — Rack tiles` | 360 × 800 | rack selection |
| Stock Out | `21 — Line editor` | 360 × 800 | line editing |
| Stock Out | `21 — Capped` | 360 × 800 | cap reached |
| Stock Out | `21 — Never received` | 360 × 800 | sheet never arrived |
| Stock Out | `21 — Close draft` | 360 × 800 | closing a draft |
| Stock Out at 412 × 915 | all six above | 412 × 915 | as above |
| Inbox | `24 — Problems` | 360 × 800 | problem queue |
| Inbox | `24 — Resolve` | 360 × 800 | resolve panel |
| Inbox | `24 — Problems, loading` | 360 × 800 | loading |
| Inbox | `24 — Problems, no internet` | 360 × 800 | offline |
| Inbox | `24 — Problems, empty` | 360 × 800 | empty |
| Inbox | `24 — Requests` | 360 × 800 | request queue |
| Inbox | `24 — Approve` | 360 × 800 | approve panel |
| Inbox | `24 — Requests, loading` | 360 × 800 | loading |
| Inbox | `24 — Requests, no internet` | 360 × 800 | offline |
| Inbox | `24 — Requests, empty` | 360 × 800 | empty |
| Inbox | `24 — At desk` | 360 × 800 | desk arrivals |
| Inbox | `24 — Desk, loading` | 360 × 800 | loading |
| Inbox | `24 — Desk, no internet` | 360 × 800 | offline |
| Inbox | `24 — Desk, empty` | 360 × 800 | empty |
| Inbox at 412 × 915 | all fourteen above | 412 × 915 | as above |
| Home and Sheets on tablet and landscape | `7 — Home, tablet` | 800 × 1280 | tablet |
| Home and Sheets on tablet and landscape | `7 — Home, landscape` | 800 × 360 | landscape |
| Home and Sheets on tablet and landscape | `22 — Sheets, tablet` | 800 × 1280 | tablet |
| Home and Sheets on tablet and landscape | `22 — Sheets, landscape` | 800 × 360 | landscape |

---

## 06-staff-inventory.html — screens 8–19, 25–28

Boards: Racks · Racks at 412 × 915 · Catalog, item, find, scan · …at
412 × 915 · History and movement · …at 412 × 915 · Users and adjust · …at
412 × 915 · Racks on tablet and landscape.

| Board | Frame | Size | States |
|---|---|---|---|
| Racks | `8 — List` | 360 × 800 | populated |
| Racks | `8 — Empty` | 360 × 800 | empty |
| Racks | `8 — Loading` | 360 × 800 | loading |
| Racks | `8 — No internet` | 360 × 800 | offline |
| Racks | `9 — Rack detail` | 360 × 800 | detail |
| Racks | `10 — New rack` | 360 × 800 | create |
| Racks | `10 — Code taken` | 360 × 800 | duplicate code |
| Racks | `10 — Edit, archive blocked` | 360 × 800 | blocked destructive |
| Racks | `11 — Label` | 360 × 800 | label preview |
| Racks | `11 — New code` | 360 × 800 | new code |
| Racks | `12 — All labels` | 360 × 800 | all labels |
| Racks at 412 × 915 | all eleven above | 412 × 915 | as above |
| Catalog, item, find, scan | `13 — List` | 360 × 800 | populated |
| Catalog, item, find, scan | `13 — Empty, FM` | 360 × 800 | empty for FM |
| Catalog, item, find, scan | `13 — No match` | 360 × 800 | no results |
| Catalog, item, find, scan | `13 — Loading` | 360 × 800 | loading |
| Catalog, item, find, scan | `13 — No internet` | 360 × 800 | offline |
| Catalog, item, find, scan | `14 — Item detail` | 360 × 800 | detail |
| Catalog, item, find, scan | `15 — New item` | 360 × 800 | create |
| Catalog, item, find, scan | `15 — Request item` | 360 × 800 | request instead |
| Catalog, item, find, scan | `16 — Start` | 360 × 800 | find start |
| Catalog, item, find, scan | `16 — Found` | 360 × 800 | found |
| Catalog, item, find, scan | `16 — Not in catalog` | 360 × 800 | unknown barcode |
| Catalog, item, find, scan | `16 — On no rack` | 360 × 800 | item on no rack |
| Catalog, item, find, scan | `16 — Arriving` | 360 × 800 | stock arriving |
| Catalog, item, find, scan | `17 — Camera` | 360 × 800 | camera |
| Catalog, item, find, scan | `17 — Gun` | 360 × 800 | hardware scanner |
| Catalog, item, find, scan | `17 — Camera off` | 360 × 800 | permission denied |
| Catalog… at 412 × 915 | all sixteen above | 412 × 915 | as above |
| History and movement | `18 — List` | 360 × 800 | populated |
| History and movement | `18 — Empty` | 360 × 800 | empty |
| History and movement | `18 — Loading` | 360 × 800 | loading |
| History and movement | `18 — No internet` | 360 × 800 | offline |
| History and movement | `19 — Adjust` | 360 × 800 | adjustment |
| History and movement | `19 — Stock in` | 360 × 800 | stock-in movement |
| History and movement at 412 × 915 | all six above | 412 × 915 | as above |
| Users and adjust | `25 — Users` | 360 × 800 | populated |
| Users and adjust | `25 — Empty` | 360 × 800 | empty |
| Users and adjust | `25 — Loading` | 360 × 800 | loading |
| Users and adjust | `25 — No internet` | 360 × 800 | offline |
| Users and adjust | `26 — User detail` | 360 × 800 | detail |
| Users and adjust | `27 — New user` | 360 × 800 | create |
| Users and adjust | `28 — Adjust stock` | 360 × 800 | adjust stock |
| Users and adjust at 412 × 915 | all seven above | 412 × 915 | as above |
| Racks on tablet and landscape | `8 — Racks, tablet` | 800 × 1280 | tablet |
| Racks on tablet and landscape | `8 — Racks, landscape` | 800 × 360 | landscape |

---

## 07-flows.html — the three end-to-end sequences

Frames here are **scaled-down thumbnails** (rendered at 180 × 400 inside a CSS
transform), so their on-screen size is 360 × 800. They repeat frames already
defined in 03/05/06 and exist to show *sequence*, not new visual design.

| Board | Frames (in order) | Flow |
|---|---|---|
| Flow 1 — Stock In → assign → picker shelves → manager sees it | `20 — Scanning`, `20 — Line editor`, `20 — Done, assign`, `29 — My work`, `30 — Scan rack`, `31 — Matches`, `32 — Fill`, `29 — All shelved`, `19 — Movement`, `7 — Home` | inbound |
| Flow 2 — Picker problem → manager resolves | `31 — Differs`, `33 — Less stock`, `33 — Sent`, `5 — Toast`, `24 — Problems`, `24 — Resolve`, `29 — My work` | exception |
| Flow 3 — Stock Out → picker picks → Received at the desk | `21 — Rack tiles`, `21 — Reserve`, `23 — Assign`, `30 — Take from`, `32 — Confirm take`, `29 — To the desk`, `24 — At desk`, `23 — Received` | outbound |

---

## 08-responsive.html — localisation, tablet, landscape, 130 % text

| Board | Frame | Size | States |
|---|---|---|---|
| Telugu — every picker screen | 19 frames: `29 — My work`, `Empty`, `Offline`, `All shelved`, `To the desk`, `30 — Go to rack`, `Gun`, `Camera off`, `Wrong rack`, `31 — Count`, `Matches`, `Differs`, `32 — Fill (IN)`, `Fill (OUT)`, `33 — Which line`, `Problem`, `Sent`, `34 — Settings`, `Messages` | 360 × 800 | Telugu, all picker states |
| Hindi — every picker screen | the same 19 frames | 360 × 800 | Hindi, all picker states |
| Tablet and landscape | `7 — Home, tablet` | 1280 × 800 | two-pane |
| Tablet and landscape | `22 — Sheets two-pane` | 1280 × 800 | two-pane |
| Picker on tablet and landscape | `29 — My work, tablet` | 800 × 1280 | tablet |
| Picker on tablet and landscape | `30 — Scan rack, landscape` | 800 × 360 | landscape |
| 360 × 800 at 130 % text | `29, My work, 130 %`, `31, Count, 130 %`, `7, Home, 130 %`, `20, Stock In, 130 %`, `29, My work, Telugu, 130 %`, `23, Sheet detail, 130 %` | 360 × 800 | 130 % text scaling |

**This is the file that justifies the two type scales.** Onest has no Telugu or
Devanagari glyphs; the export falls back to `"Noto Sans"`, `"Noto Sans Telugu"`,
`"Noto Sans Devanagari"`. The 130 % frames are the wrap/clip budget for every
screen.

---

## 09-checklist.html — coverage audit

Boards: **Coverage checklist** (a text checklist, no frames) and **Self-check
and golden-screen audit** (4 frames).

| Board | Frame | Size | Purpose |
|---|---|---|---|
| Self-check and golden-screen audit | `8 — Racks, 4 px grid` | 360 × 800 | grid audit |
| Self-check and golden-screen audit | `7 — Home, 4 px grid` | 360 × 800 | grid audit |
| Self-check and golden-screen audit | `29 — My work, 4 px grid` | 360 × 800 | grid audit |
| Self-check and golden-screen audit | `31 — Count, 4 px grid` | 360 × 800 | grid audit |

---

# App screen → design frame

Every file under `src/screens`, mapped to the frames that define it. "NO
DESIGN — ask" means the export has no frame for it and the design intent must be
confirmed before that screen is built.

## Registered screens (`src/navigation/types.ts`)

| App screen | Design frame(s) | File |
|---|---|---|
| `LoginScreen.tsx` | `1 — Splash`, `2 — Sign in` (+ 5 error states) | 04-shared |
| `HomeScreen.tsx` | `7 — Manager`, `7 — Floor manager`, `Empty`, `Loading`, `Offline` | 05-staff-sheets-stock |
| `SettingsScreen.tsx` | `6 — Settings`, `6 — Camera off`, `More tab` | 04-shared |
| `NotificationsScreen.tsx` | `5 — List`, `Empty`, `Loading`, `No internet`, `Android push`, `In-app toast` | 04-shared |
| `SheetsScreen.tsx` | `22 — All`, `Need picker`, `Empty`, `Loading`, `No internet` | 05-staff-sheets-stock |
| `sheet/SheetDetailScreen.tsx` | `23 — Draft`, `Needs picker`, `Assign, busy refused`, `Cancel asks reason`, `In progress`, `Cancel blocked`, `At desk` | 05-staff-sheets-stock |
| `sheet/SheetHeader.tsx` | `23 — In progress` header | 05-staff-sheets-stock |
| `sheet/SheetActions.tsx` | `23 — Assign`, `23 — Cancel asks reason`, `23 — Cancel blocked` | 05-staff-sheets-stock |
| `sheet/SheetLines.tsx` | `23 — In progress` line list | 05-staff-sheets-stock |
| `sheet/SheetIssues.tsx` | `23 — At desk`, `24 — Problems` | 05-staff-sheets-stock |
| `sheet/SheetTimeline.tsx` | `23 — In progress` timeline | 05-staff-sheets-stock |
| `sheet/shared.tsx` | supporting pieces of the above | 05-staff-sheets-stock |
| `stock/StockInScreen.tsx` | `20 — Draft found`, `Scanning`, `Line editor`, `Merged line`, `New barcode, FM`, `Requested`, `New barcode, manager`, `Done, assign` | 05-staff-sheets-stock |
| `stock/StockOutScreen.tsx` | `21 — Start`, `21 — Rack tiles` (+ remaining `21` frames) | 05-staff-sheets-stock |
| `stock/InLineEditor.tsx` | `20 — Line editor`, `20 — Merged line` | 05-staff-sheets-stock |
| `stock/OutLineEditor.tsx` | `21 — Line editor`, `21 — Capped` | 05-staff-sheets-stock |
| `stock/RackPickerPanel.tsx` | `21 — Rack tiles`, `20 — Done, assign` | 05-staff-sheets-stock |
| `stock/shared.tsx` | supporting pieces of the above | 05-staff-sheets-stock |
| `inbox/InboxScreen.tsx` | `24 — Problems`, `Requests`, `At desk` (+ loading/empty/offline) | 05-staff-sheets-stock |
| `inbox/ProblemsTab.tsx` | `24 — Problems`, `Problems, loading`, `Problems, empty`, `Problems, no internet` | 05-staff-sheets-stock |
| `inbox/RequestsTab.tsx` | `24 — Requests`, `Requests, loading`, `Requests, empty`, `Requests, no internet` | 05-staff-sheets-stock |
| `inbox/DeskTab.tsx` | `24 — At desk`, `Desk, loading`, `Desk, empty`, `Desk, no internet` | 05-staff-sheets-stock |
| `inbox/ResolvePanel.tsx` | `24 — Resolve` | 05-staff-sheets-stock |
| `inbox/ReviewPanel.tsx` | `24 — Approve` | 05-staff-sheets-stock |
| `inbox/RecentSection.tsx` | `5 — List` recent style; no dedicated inbox frame | 04-shared |
| `inbox/shared.tsx` | supporting pieces of the above | 05-staff-sheets-stock |
| `RacksScreen.tsx` | `8 — List`, `Empty`, `Loading`, `No internet` | 06-staff-inventory |
| `RackDetailScreen.tsx` | `9 — Rack detail` (+ `28 — Adjust stock` as its panel) | 06-staff-inventory |
| `CreateRackScreen.tsx` | `10 — New rack`, `10 — Code taken` | 06-staff-inventory |
| `EditRackScreen.tsx` | `10 — Edit, archive blocked` | 06-staff-inventory |
| `RackQrScreen.tsx` | `11 — Label`, `11 — New code` | 06-staff-inventory |
| `StockScreen.tsx` | the header and sub-tab row of `8 — List` | 06-staff-inventory |
| `LabelsPdfScreen.tsx` | `11 — Label`, `11 — New code`, `12 — All labels` | 06-staff-inventory |
| `racks/RackLabel.tsx` | the printed label object in `11 — Label` and `12 — All labels` | 06-staff-inventory |
| `racks/AdjustPanel.tsx` | `28 — Adjust stock` | 06-staff-inventory |
| `CatalogScreen.tsx` | `13 — List`, `Empty, FM`, `No match`, `Loading`, `No internet` | 06-staff-inventory |
| `SkuDetailScreen.tsx` | `14 — Item detail` | 06-staff-inventory |
| `inventory/ItemCards.tsx` | the cards `13 — List`, `14 — Item detail`, `16 — Found`, `16 — Arriving` and `18 — List` all draw | 06-staff-inventory |
| `inventory/UserCards.tsx` | the rows `25 — Users` and the permission cards `26 — User detail` draw | 06-staff-inventory |
| `inventory/SkuPhotoBlock.tsx` | the photo block of `15 — New item` | 06-staff-inventory |
| `inventory/strings.ts` | the copy of every screen above | 06-staff-inventory |
| `CreateSkuScreen.tsx` | `15 — New item`, `15 — Request item` (edit mode has no frame; same form) | 06-staff-inventory |
| `FindStockScreen.tsx` | `16 — Start`, `Found`, `Not in catalog`, `On no rack`, `Arriving` | 06-staff-inventory |
| `FindScanScreen.tsx` | `17 — Camera`, `17 — Gun`, `17 — Camera off` | 06-staff-inventory |
| `HistoryScreen.tsx` | `18 — List`, `Empty`, `Loading`, `No internet` | 06-staff-inventory |
| `MovementDetailScreen.tsx` | `19 — Adjust`, `19 — Stock in` | 06-staff-inventory |
| `UsersScreen.tsx` | `25 — Users`, `Empty`, `Loading`, `No internet` | 06-staff-inventory |
| `UserDetailScreen.tsx` | `26 — User detail` | 06-staff-inventory |
| `CreateUserScreen.tsx` | `27 — New user` | 06-staff-inventory |
| `PickerHomeScreen.tsx` | `29 — Assigned`, `Empty`, `Loading`, `Offline`, `Taken back`, `All shelved`, `To the desk` | 03-picker |
| `picker/PickerLineScreen.tsx` | `30 — Scan rack`, `Gun`, `Camera off`, `Wrong rack`, `Take from (OUT)` | 03-picker |
| `picker/RackStep.tsx` | `30 — Scan rack`, `30 — Go to rack` | 03-picker |
| `picker/CountStep.tsx` | `31 — Count empty`, `31 — Matches`, `31 — Differs` | 03-picker |
| `picker/FillStep.tsx` | `32 — Fill (IN)`, `32 — Fill (OUT)`, `32 — Saving`, `32 — Already recorded` | 03-picker |
| `picker/PickerBody.tsx` | the shared body of `30`/`31`/`32` | 03-picker |
| `picker/shared.tsx` | supporting pieces of the above | 03-picker |
| `EditGodownScreen.tsx` | **NO DESIGN — ask** | — |
| `dev/GalleryScreen.tsx` | **NO DESIGN — ask** (dev-only, not in the export) | — |

## Screens with NO DESIGN — ask

| App screen | Why it needs a decision |
|---|---|
| `src/screens/EditGodownScreen.tsx` | The export has no godown / warehouse-settings screen. `6 — Settings` may or may not be intended to cover it. |
| `src/screens/dev/GalleryScreen.tsx` | Dev-only primitive gallery. Not part of the product design; rendered from the primitives themselves. |
| `inbox/RecentSection.tsx` | No dedicated frame. Reuses the `5 — List` row style — confirm before building. |

## Notes and defects found in the export

These are defects **in the design files**, recorded so nobody mistakes them for
tokens:

1. **`#1a56db` is not a token.** Chrome's UA default link colour. The Home
   quick-action tiles (`<a>Stock In`, `<a>Stock Out`) and every tab-bar item
   (`<a>Home`, `<a>Sheets`) never set `color`, so they inherit it. The visible
   label is rescued by a child span with an explicit `#111111`, which is why it
   is not obvious on screen. Any blue seen on those anchors is this artefact.
2. **`#000000` is not a token.** Also UA default, on the transparent semantic
   `<button>` / `<input>` overlay elements the export uses for hit targets.
   Those elements are unstyled by the design CSS (Chrome renders them
   `Arial 13.3333px / #000000`), which is why the type histogram contains an
   `Arial` bucket. The visible text sits in styled child spans, so the rendered
   design is correct — but the `Arial 13.3333px` rows must not enter the type
   scale.
3. **`#101010` and `#161616` are real but undocumented.** Neither appears in
   the designer's `ar-range-tokens-v2.json`, yet both are used inside frames:
   `#101010` (273 uses) is the neutral-dark tag/cancel text used by the `Busy`
   chip, and `#161616` (44 uses) is the camera viewfinder plate (the dark
   rounded-20 panel behind "Point at a barcode" / `Paused`). They are carried in
   `design/tokens/ar-range-tokens.json` under `measuredUndocumented` and are
   flagged for the designer rather than being silently promoted to tokens.
4. **`#767676` / `2px inset #767676`** is the UA inset border on unstyled inputs
   and is excluded.
5. **Home tile truncation.** `Stock Out` renders as `Stock O…` in the 360-wide
   frame — the label does not fit the tile. Flagged to the designer; not a
   token change.
6. **The empty-state disc is 64 + a 1 px ring.** Every empty frame measures
   the disc at 66 × 66, because the export's CSS sets a 64 px CONTENT box and
   draws the border outside it. `slots.emptyDisc` is 66 so React Native's
   border-box width renders what the frame shows; 64 is the content size, not
   the size on screen.
7. **`Field`'s label-to-box gap is 4.** `2 — Sign in`, `15 — New item` and
   `27 — New user` all draw the box 4 under its 13/18 label — the design's own
   `labelToValue` token. A larger gap reads as a different form.
8. **The chip group's vertical padding is hit area, not spacing.** The board
   draws each pill in a 48-high box overhung by 4 (`margin: -4px 0`). The
   pills themselves are a flush 40-high row: `12 — All labels` puts them at
   72 under its 72-high child header and `13 — List` at 200, ten under a
   search field ending at 190. `chipGroup` therefore carries no vertical
   padding.