# InWhen — Test plan

**Step 12 rewrite.** Two parts: **A** walks every screen against the frame
that defines it, and **B** walks the 33 flow scenarios end to end. A failure
in A means the app has drifted from the design; a failure in B means it has
drifted from the spec.

Part A is where the app screenshots come from. `npm run compare -- <step>`
stitches `design PNG | app PNG` side by side, and it wants
`design/renders/<step>/compare/app-<frame>.png` for each frame — take those
on a device or simulator while working through part A. (Step 12 deleted the
Maestro driver that used to capture them: it needed a booted simulator, an
installed app and a local Supabase, so it only ever ran on one machine.)

Run on a real iPhone wherever a camera, a torch or a Bluetooth scanner is
involved; the Simulator is fine for everything else. Where a rack scan is
needed on the Simulator, use the `TYPE RACK CODE` fallback under the
viewfinder on the picker line screen.

---

## Setup

1. Run migrations `001` → `006`, then `007`, `008`, **`008b`**, `009` — see
   `README.md` for the order and why `008b` must follow `008`.
2. Load `supabase/verify/seed_demo.sql` in the Supabase SQL Editor. It
   creates racks `A-01`–`A-03` (zone A), `B-12`, `B-13` (zone B, "fast
   movers"), `C-04` (zone C, "overflow"); six Indian FMCG SKUs with
   well-formed `890…` barcodes; users `manager@demo.local` (Manager),
   `fm@demo.local` (FloorManager), `picker1@demo.local` and
   `picker2@demo.local` (Pickers) — **all password `demo1234`** — and, acting
   as the FM, one IN sheet (4 lines) assigned to picker1 plus one empty OUT
   draft. It is not rolled back.
3. Verify with `supabase/verify/006_smoke.sql` (ends `SMOKE OK`),
   `007_smoke.sql` and `008_verify.sql` (EXPECTED comments per role).
4. Keep the SQL Editor in a second tab for the *Verify in DB* lines.

### Seeded accounts

| Account | Password | Template | What it can reach |
|---|---|---|---|
| `manager@demo.local` | `demo1234` | Manager | all five tabs; every permission except `manage_permissions` |
| `fm@demo.local` | `demo1234` | FloorManager | Home, Sheets, Inbox, Stock; **no** Racks or Users administration, no History |
| `picker1@demo.local` | `demo1234` | Picker | the picker shell only: My work, a line, report a problem, settings, messages |
| `picker2@demo.local` | `demo1234` | Picker | the same, for the two-picker flows |

### Seed facts you will rely on

| Fact | Value |
|---|---|
| Tata Salt 1 kg barcode | `8901030012341` (pack 12) |
| Parle-G 200 g barcode | `8901719112348` (pack 24) |
| Amul Taaza 1 L barcode | `8901262012348` (pack 12) |
| Seed IN sheet | assigned to picker1, `open`, 4 lines |
| Seed OUT sheet | one empty `draft` |

---

# Part A — every screen against its frame

`docs/PARITY.md` has the full per-screen table (frames designed, frames
rendered, sizes, states, languages, gaps). This is the walk: for each row,
open the screen and compare it with the PNG in `design/renders/`.

| # | Screen | Route | Frame to compare | What must match |
|---|---|---|---|---|
| 1 | Splash | — | `step6/01-splash.png` | brand disc + wordmark on white; fades under `ready` |
| 2 | Sign in | `Login` | `step6/02-sign-in.png` | brand row · label→box gap 4 · focus ring 2 px ink · eye inside the password box · 56 ink pill · footer |
| 2b | Sign in states | `Login` | `02-wrong-password` · `02-session-ended` · `02-account-off` · `02-no-internet` · `02-signing-in` | red ring + inline message · the three banners · the busy pill |
| 3 | Update needed | — | `step6/03-update-needed.png` | disc + `refresh-cw` · `from → to` · the notice card · one `Reload` pill |
| 4 | Something broke | — | `step6/04-something-broke.png` | amber disc · `Your work is saved` · the error card with `ERR-XXXX`, the time, **the full message below the code**, and the copy disc · `Home` + `Reload` |
| 5 | Notifications | `Notifications` | `step6/05-list.png`, `05-empty`, `05-loading`, `05-no-internet` | row anatomy (title, body, time, unread dot) · `Mark all read` in the toolbar |
| 5b | In-app toast | any | `step6/05-in-app-toast.png` | ink pill, alert glyph, the notification's title, **underlined `View` that navigates** |
| 6 | Settings | `Settings` | `step6/06-settings.png` | profile card with the role tag · three row cards · green `Toggle` · green `ON` tag |
| 7 | Home | `Home` | `step7/7-manager.png`, `7-floor-manager`, `7-empty-manager`, `7-empty-fm`, `7-loading`, `7-offline` | two quick tiles (88 high) · `Needs attention` rows · three stat cards · `Recent sheets` · tab bar with the active dot |
| 8 | Racks | `Stock → Racks` | `step9/8-list.png`, `8-empty`, `8-loading`, `8-no-internet` | filled ink `+` disc · labels disc · zone sections · gauge **with its word** · `RESERVED` tag |
| 9 | Rack detail | `RackDetail` | `step9/9-rack-detail.png` | ink inverted header · `ZONE` tag + gauge · summary card · contents rows with `available` and tags · two-up Stock out / Stock in |
| 10 | New / edit rack | `CreateRack`, `EditRack` | `step9/10-new-rack.png`, `10-code-taken`, `10-edit-archive-blocked` | close disc · three fields · red ring + server string · the archive block banner |
| 11 | Rack label | `RackQr` | `step9/11-label.png`, `11-new-code` | label card, QR block, `Share PDF`, rotate action |
| 12 | All labels | `RackLabels` | `step9/12-all-labels.png` | zone chips · the label grid · `PDF LABELS` → the OS share sheet |
| 13 | Catalog | `Stock → Catalog` | `step9/13-list.png`, `13-empty-fm`, `13-no-match`, `13-loading`, `13-no-internet` | `+` disc · filter chips `All / Incoming / None` · cards with photo, name, barcode, `on hand`, `INCOMING` |
| 14 | Item detail | `Sku` | `step9/14-item-detail.png` | ink header · code + `PER BOX` tags · summary card · `On racks` rows · `History` row |
| 15 | New item | `CreateSku` | `step9/15-new-item.png`, `15-request-item` | the form · the photo block · the FM's `Request item` instead of `Create` |
| 16 | Find | `Stock → Find` | `step9/16-start.png`, `16-found`, `16-not-in-catalog`, `16-on-no-rack`, `16-arriving` | search + scan · summary card · `On racks` rows · `arriving on IN-…` |
| 17 | Scan | `FindScan` | `step9/17-camera.png`, `17-gun`, `17-camera-off` | white child header · the inset dark plate, torch disc, reticle, hint pill · `Camera` / `Gun`. The plate is 200 (`slots.finderPlate`) — the frame measures 459, which is why the height is *set* rather than measured (`PARITY.md` §B) |
| 18 | History | `Stock → History` | `step9/18-list.png`, `18-empty`, `18-loading`, `18-no-internet` | filter chips `All / In / Out / Adjust` · day sections · signed rows with the rack tag |
| 19 | Movement detail | `MoveDetail` | `step9/19-adjust.png`, `19-stock-in` | ink header with the signed title · `Before → After` card · the sheet card |
| 20 | Stock In | `StockIn` | `step8/20-draft-found.png`, `20-scanning`, `20-line-editor`, `20-merged-line`, `20-new-barcode-fm`, `20-requested`, `20-new-barcode-manager`, `20-done-assign` | number + `DRAFT` + `Saved` row · plate · lines with gauges · the editor sheet · the assign block with free-picker chips |
| 21 | Stock Out | `StockOut` | `step8/21-start.png`, `21-rack-tiles`, `21-line-editor`, `21-capped`, `21-never-received`, `21-close-draft` | rack tiles with `available`, gauges and tags · `Reserved now` · the cap refusal |
| 22 | Sheets | `Sheets` | `step7/22-all.png`, `22-need-picker`, `22-empty`, `22-loading`, `22-no-internet` | free-pickers strip · sheet cards with tags and the `STALE` tag · the filter chips |
| 23 | Sheet detail | `SheetDetail` | `step7/23-draft.png`, `23-needs-picker`, `23-assign-busy-refused`, `23-cancel-asks-reason`, `23-in-progress`, `23-cancel-blocked`, `23-at-desk` | ink header · lines with `DONE` / `CANCELLED` · the timeline · the action bar; the assign sheet's `BUSY` rows and refusal banner |
| 24 | Inbox | `Inbox` | `step8/24-problems.png`, `24-resolve`, `24-requests`, `24-approve`, `24-at-desk`, and each tab's loading / empty / offline | three tabs with counts · `Last 7 days` switch · the two sheets' choice pills · the inline `Received` |
| 25 | Users | `Users` | `step9/25-users.png`, `25-empty`, `25-loading`, `25-no-internet` | role tags · active/inactive · the `+ USER` header action |
| 26 | User detail | `UserDetail` | `step9/26-user-detail.png` | the three permission groups with the frames' short labels · the account switch tag · Admin's ticks locked |
| 27 | New user | `CreateUser` | `step9/27-new-user.png` | name, email, temp password · the four role templates · email `next`, password `go` |
| 28 | Adjust stock | `AdjustPanel` | `step9/28-adjust-stock.png` | the sheet on the rack detail · new quantity · reason (3 chars minimum) |
| 29 | My work | `PickerHome` | `step5/29-assigned.png`, `29-empty`, `29-loading`, `29-offline`, `29-taken-back`, `29-all-shelved`, `29-to-the-desk` | sheet card with progress · `Up next` card with the rack pill · `Report a problem` · the finished card |
| 30 | Go to rack | `PickerLine` | `step5/30-scan.png`, `30-gun`, `30-camera-off`, `30-wrong-rack`, `30-take-from` | the 52 pill · the plate · the step counter · the OUT copy |
| 31 | Count | `PickerLine` | `step5/31-count-empty.png`, `31-matches`, `31-differs` | `Rack` vs `Sheet says` · the counted card with `Matches sheet` / `6 short` · the keys · `Same as sheet (N)` · the CTA's three states |
| 32 | Fill | `PickerLine` | `step5/32-fill-in.png`, `32-fill-out`, `32-saving`, `32-already-recorded` | five rows, gauge **and** word · `Now` · the selected ink pill with a check · `✓ Confirm 24 → B-14` / `✓ Confirm take 24` |
| 33 | Report a problem | `PickerProblem` | `step5/33-which-line.png`, `33-nothing-picked`, `33-less-stock`, `33-recording`, `33-recorded`, `33-sent` | five reason pills · `How many?` · the voice row · `Sent to manager` |
| 34 | Picker settings / messages | `Settings`, `Notifications` | `step5/34-settings.png`, `34-messages` | the sound and haptics toggles · the Language row with three chips · the message rows |

### Part A also covers

- **Tablet (800 × 1280)** — `7 — Home, tablet`, `22 — Sheets, tablet`,
  `8 — Racks, tablet`, `29 — My work, tablet`, `31 — Count, tablet`: the
  column caps at 640 and centres, headers inset by 100.
- **Landscape (800 × 360)** — `7 — Home, landscape`, `22 — Sheets, landscape`,
  `8 — Racks, landscape`, `29 — My work, landscape`, `30 — Scan rack,
  landscape`: the one-row 64-high header, the finder plate beside the context.
- **130 % text** — the six `130 %` frames: the Home tile truncates with a tail
  ellipsis, the stat row wraps to content-width cards, a rack code shrinks to
  80 % before it would truncate, and a tag pair stacks rather than clip.
- **Telugu and Hindi** — Settings → Language, then walk 29/30/31/32/33. Onest
  has no Telugu or Devanagari glyphs, so those lines render in Noto at the
  same sizes; item names, rack codes, numbers and sheet numbers stay in
  Latin digits.
- **Both platforms** — the press dim (iOS) against the ripple (Android), the
  edge swipe against the hardware back key, the tab bar's bottom inset, and
  the keyboard lifting a form on both (`docs/DESIGN.md` §8).

---

# Part B — the 34 flow scenarios

Each scenario names the frames it should look like, so a pass is visual, not
just "the toast appeared".

### Sheets and stock

1. **Admin login lands on Home.** Sign in as `manager@demo.local`. Home with
   the role in the sub line. *Verify:* `select full_name, role_template from
   public.profiles where email='manager@demo.local';`
2. **Picker login lands on My work**, with no tabs. *Verify:* the assigned IN
   sheet row.
3. **FM sees no Racks or Users administration** — the Stock tab's Racks
   sub-tab and More → Users are absent.
4. **Stock In: scan a known barcode → units → rack → line.** The line appears
   with the rack tag and the sheet number appears in the header.
5. **Stock In: boxes × units.** `Boxes`/`Units` segmented; `5 × 10 = 50
   units`; the CTA reads `Add 50 → B-12`.
6. **Stock In: the same SKU and rack merges** into one line (`20 — Merged
   line`).
7. **Stock In: an unknown barcode.** An FM gets `Request item`, not a create;
   the manager approves it from Inbox → Requests (`24 — Approve`) and the line
   can then be added.
8. **Stock In: Done → open → Sheets shows it under `NEEDS PICKER`.**
9. **Assign.** Pick a free picker; assigning a **busy** picker is refused with
   `23 — Assign, busy refused` and the busy picker's sheet number.
10. **Picker: the wrong rack is refused** with the expected code shown.
11. **Picker: a count mismatch → report a problem → the manager resolves it →
    stock equals the count.** The short count shows `6 short` with the CTA
    becoming `⚑ Report problem`.
12. **Picker: rack full → change rack → the line moves.**
13. **Picker: fill level set → Racks shows the colour and the word.**
14. **IN completes → the manager's Home `Incoming` drops to 0.**
15. **Stock Out: rack tiles show `available`, not `on hand`.**
16. **Stock Out: over-available is refused** with `Only N available`.
17. **Two FMs, one rack, same SKU.** `npm run race` proves the RPC never
    double-reserves.
18. **Stock Out end to end:** reserve → assign → picker takes → `29 — To the
    desk` → Inbox → Desk → `Received` → the sheet is `completed`.
19. **Cancelling an OUT draft releases the reservation.**
20. **Cancelling after the first line is done is blocked** (`23 — Cancel
    blocked`).
21. **Reassign mid-sheet; the old picker sees `taken back`.**
22. **Find shows available / reserved / incoming**, and `arriving on IN-…` for
    unshelved stock.
23. **Rack QR prints and rotates**, and the PDF opens the OS share sheet.
24. **An item photo uploads and shows on the picker card.**
25. **A voice note records, uploads and plays in the Inbox resolve sheet.**
26. **Notifications: the bell count, the tap's destination, `Mark all read`,
    and the in-app toast's `View`.**
27. **Adjust stock** (manager correction) — the reason is required and the
    movement shows `ADJUST` with Before → After.
28. **A disabled account** cannot sign in (`2 — Account off`).
29. **The update-required gate** blocks the app below `min_version`.
30. **Telugu picker** — every picker screen in te, then hi.
31. **The stale-draft flag** — a draft unassigned for over four hours is
    tagged `STALE` on the Sheets board and Sheet Detail.
32. **Privacy** — a picker cannot read another user's email.
33. **Offline and recovery.** Kill the network: every list shows its offline
    state, the sub line reads `OFFLINE · TAP RETRY`, pull to refresh retries,
    and a write made offline fails with a banner rather than silently.
34. **Backlog end to end (rack full → desk → new sheet).** Seed: IN sheet
    `IN-0099` with one line (24 × Detergent → `B-12`), no count entered.
    FM1 holds `create_sheet`, picker1 and picker2 hold `pick_sheet`, the
    manager holds `resolve_issue`.
    1. **FM1: Sheets → `IN-0099` → assign picker1.** *Verify row by row:*
       `sheets.status = 'assigned'` on `IN-0099`;
       `sheets.assigned_to = <picker1>` on `IN-0099`.
    2. **picker1: My work → `B-12` line → scan the rack → PROBLEM (no
       count) → Rack full → SEND.** *Verify:* `sheet_lines.status =
       'escalated'` on the line; `sheet_issues.kind = 'rack_full'`,
       `sheet_issues.status = 'open'`, `sheet_issues.counted_qty IS NULL`
       on the new issue.
    3. **Manager: Inbox → Problems → open the issue → TO BACKLOG →
       confirm.** The choice reads `Picker brings 24 Detergent to the desk.
       Nothing is shelved.` *Verify:* `sheet_lines.status = 'backlogged'`
       on the line; `backlog_items.status = 'awaiting_desk'`,
       `backlog_items.qty_units = 24`,
       `backlog_items.source_line_id = <the line>`; `sheets.status =
       'completed'` on `IN-0099`; `sheets.unit_count = 0` on `IN-0099`;
       picker1's My work shows `All shelved · 1 to desk` and no active
       sheet.
    4. **FM1: Home → `1 items at desk` → Backlog → Coming to desk →
       RECEIVED → confirm; then At desk → tick the item → NEW INWARD SHEET
       → Stock In opens → From backlog row → rack `B-07` (linked) → qty 24
       → ADD LINE → Done → assign picker2.** *Verify after RECEIVED:*
       `backlog_items.status = 'held'`,
       `backlog_items.received_by = <FM1>`; `movements.type =
       'backlog_in'`, `movements.qty = 24`, `movements.qty_before = 0`,
       `movements.qty_after = 24`, `movements.rack_id IS NULL`,
       `movements.rack_code = 'DESK'`. *Verify after ADD LINE:*
       `sheet_lines.status = 'pending'`,
       `sheet_lines.backlog_item_id = <the item>`,
       `sheet_lines.qty_units = 24` on the new sheet;
       `backlog_items.qty_units = 24` still (never mutated).
    5. **picker2: My work → new sheet → `B-07` line → scan → count 24 →
       fill → CONFIRM.** *Verify:* `sheet_lines.status = 'done'` on the new
       line; two movement rows: `movements.type = 'in'`,
       `movements.qty = 24` on `B-07`, and `movements.type =
       'backlog_out'`, `movements.qty = 24`, `movements.qty_before = 24`,
       `movements.qty_after = 0`, `movements.rack_code = 'DESK'`;
       `backlog_items.status = 'reissued'`.

---

## Fix-up log

Record every difference found in Part A or B here, with the frame, the
symptom, and whether it was fixed or filed in `docs/PARITY.md`.

| Date | Frame | Symptom | Outcome |
|---|---|---|---|
| Step 12 | `5 — In-app toast` | the pill had no `View` action | **fixed** in Step 12 |
| Step 12 | `17 — Camera`, `30 — Scan rack` | the finder plate's height matched no measured frame | **fixed** in Step 12b — the heights are set (`slots.finderPicker`), the note in `docs/PARITY.md` §B records why |
| Step 12 | `4 — Something broke` | the frame prints an error code, the app printed the message | **fixed** in Step 12b — `ERR-XXXX`, a fingerprint of `name + message`, with the message kept below it |
