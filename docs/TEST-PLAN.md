# AR Range — Test Plan (Prompt 12)

Run on a real iPhone where a camera is needed; Simulator for everything
else. One SQL check per scenario — paste into the Supabase SQL Editor.

## Setup

1. Run migrations `001` → `006` in order (see `README.md`).
2. Load `supabase/verify/seed_demo.sql` in the SQL Editor. It creates
   racks `A-01`–`A-03`, `B-12`, `B-13` (zone B, "fast movers"), `C-04`
   (zone C, "overflow"); six Indian FMCG SKUs; users `manager@demo.local`
   (manager), `fm@demo.local` (floor manager), `picker1@demo.local` and
   `picker2@demo.local` (pickers) — all password `demo1234`. It also opens
   one IN sheet assigned to picker1 and leaves one empty OUT draft.
3. **Simulator**: log in as `manager@demo.local`. **iPhone**: log in as
   `picker1@demo.local`. Where a rack scan is needed on Simulator, use the
   `__DEV__` fallback on the picker line screen — `TYPE RACK CODE` + `Go`
   below the viewfinder — instead of the camera.
4. Keep the SQL Editor open in a second tab for the *Verify in DB* checks.

Seed facts you will rely on:

| Fact | Value |
|---|---|
| Tata Salt 1kg barcode | `8901030012341` (pack 12) |
| Parle-G 200g barcode | `8901719112348` (pack 24) |
| Amul Taaza 1L barcode | `8901262012348` (pack 12) |
| Seed IN sheet | 24 Tata Salt → A-01, 48 Parle-G → A-02, 12 Amul → B-12, assigned to picker1 |

---

## 1. Admin login lands on Home with Admin cells

- **Login**: `manager@demo.local` / `demo1234` on Simulator.
- **Steps**: Sign in. Look at Home.
- **Expected on screen**: Godown name, your name, role "Manager"; Stock In +
  Stock Out buttons; grid cells SHEETS, FIND STOCK, CATALOG, RACKS, HISTORY,
  INBOX, USERS, SETTINGS, theme toggle.
- **Verify in DB**: `select full_name, role_template from public.profiles where email = 'manager@demo.local';`

## 2. Picker login lands on My work

- **Login**: `picker1@demo.local` / `demo1234` on iPhone.
- **Steps**: Sign in.
- **Expected on screen**: "My work" with the seed IN sheet number, lines
  grouped by rack, progress bar, SETTINGS, PROBLEM WITH THE SHEET? — no
  Home, no Stock In/Out.
- **Verify in DB**: `select s.number, s.status, s.assigned_to = (select id from public.profiles where email='picker1@demo.local') as mine from public.sheets s where s.type='in' and s.status in ('assigned','in_progress') order by s.created_at desc limit 1;`

## 3. FM Home cells exactly per SPEC §2

- **Login**: `fm@demo.local` / `demo1234` on Simulator (second account, or
  sign out manager first).
- **Steps**: Sign in. Look at Home.
- **Expected on screen**: Stock In, Stock Out, SHEETS, FIND STOCK, CATALOG,
  INBOX, SETTINGS. No RACKS (FM has no rack perms), no USERS, no HISTORY
  (FM has no view_history). This matches SPEC §2's five plus INBOX/SETTINGS
  (see GAPS.md — deliberate).
- **Verify in DB**: `select permission, granted from public.user_permissions where user_id = (select id from public.profiles where email='fm@demo.local') order by 1;`

## 4. Stock In: catalog tap → units → rack → line; sheet number appears

- **Login**: `fm@demo.local`.
- **Steps**: Stock In → tap Tata Salt 1kg in the catalog → UNITS → 6 →
  pick rack A-03 → ADD LINE.
- **Expected on screen**: Toast `Added 6 × Tata Salt 1kg to A-03 · IN-…`;
  header shows `IN · IN-000…`; line appears under Lines on this sheet.
- **Verify in DB**: `select s.number, l.sku_name, l.rack_code, l.qty_units, l.status from public.sheet_lines l join public.sheets s on s.id=l.sheet_id where s.type='in' and s.status='draft' order by s.created_at desc limit 3;`

## 5. Stock In: boxes × units math

- **Login**: `fm@demo.local`.
- **Steps**: Stock In → Parle-G → BOXES → 2 boxes × 24 → rack A-03 →
  ADD LINE.
- **Expected on screen**: Math line reads `2 boxes × 24 = 48 units`; toast
  says `Added 48 × …`; line sub reads `2 boxes × 24`.
- **Verify in DB**: `select l.box_count, l.pack_qty, l.qty_units from public.sheet_lines l join public.sheets s on s.id=l.sheet_id where s.type='in' and s.status='draft' and l.sku_name like 'Parle%' order by l.created_at desc limit 1;`

## 6. Stock In: merge same SKU+rack

- **Login**: `fm@demo.local`.
- **Steps**: With the sheet from scenario 5 open, add Parle-G again →
  BOXES → 1 × 24 → same rack A-03 → ADD LINE.
- **Expected on screen**: Toast says `… · now 72 on this line`; still one
  Parle-G line on the sheet; sheet still shows 2 lines.
- **Verify in DB**: `select count(*) as lines, max(qty_units) as units from public.sheet_lines l join public.sheets s on s.id=l.sheet_id where s.id = (select id from public.sheets where type='in' and status='draft' order by created_at desc limit 1) and l.sku_name like 'Parle%';`

## 7. Stock In: unknown barcode → request → manager approves with edit → FM adds the line

- **Login**: `fm@demo.local` first, then `manager@demo.local` on a second
  device/Simulator.
- **Steps**: (a) FM: Stock In → scan or catalog-search unknown barcode
  `8909999111115` → action sheet → REQUEST ITEM → name "Test Soap",
  pack 6 → SEND REQUEST. (b) Manager: Home → INBOX → Item requests →
  open it → change name to "Test Soap 500" → APPROVE. (c) FM: Stock In →
  catalog now lists Test Soap → add 6 units to A-03.
- **Expected on screen**: (a) toast `Sent. You'll be told when it's
  approved.` (b) request row moves to Recent → `Approved · Test Soap 500`.
  (c) catalog shows the SKU; line adds.
- **Verify in DB**: `select r.status, r.created_sku_id is not null as created, s.name, s.pack_qty from public.catalog_requests r left join public.skus s on s.id=r.created_sku_id where r.barcode='8909999111115';`

## 8. Stock In: Done → open → Sheets shows Needs a picker

- **Login**: `fm@demo.local`.
- **Steps**: Finish scenario 7's sheet (add at least one line if needed) →
  DONE.
- **Expected on screen**: Toast `IN-… is open. Assign a picker.` → Sheet
  Detail opens → back → Sheets board shows it under **Needs a picker**.
- **Verify in DB**: `select number, status from public.sheets where type='in' and status='open' order by created_at desc limit 1;`

## 9. Assign to picker1; assign to busy picker refused with sheet number

- **Login**: `manager@demo.local` (or FM).
- **Steps**: (a) Sheets → open the sheet from scenario 8 → ASSIGN PICKER →
  picker2. (b) Try assigning picker2 to another open IN sheet (or reassign
  the same one to picker2 while picker1 is on it — instead: assign picker1
  to the new sheet, then try picker1 on another).
- **Expected on screen**: (a) toast `IN-000… → Picker Two`; picker2's My
  work shows the sheet. (b) Tapping a busy picker in the assign sheet says
  `… is on IN-000…` and refuses.
- **Verify in DB**: `select s.number, p.full_name from public.sheets s join public.profiles p on p.id=s.assigned_to where s.status in ('assigned','in_progress') order by s.created_at desc limit 5;`

## 10. Picker: wrong rack refused with expected code

- **Login**: `picker1@demo.local` on iPhone.
- **Steps**: My work → tap the first line (Tata Salt → A-01) → scan (or
  TYPE RACK CODE) a different rack, e.g. `A-02`.
- **Expected on screen**: Red banner `Wrong rack` / `This is A-02. Go to
  A-01.`; step stays on scan.
- **Verify in DB**: `select l.status, count(i.id) as issues from public.sheet_lines l left join public.sheet_issues i on i.line_id=l.id where l.sku_name like 'Tata%' group by l.id, l.status;`

## 11. Picker: count mismatch → problem → manager accepts count → stock equals count

- **Login**: `picker1@demo.local` (iPhone) + `manager@demo.local`
  (Simulator).
- **Steps**: (a) Picker: scan A-01 (or TYPE RACK CODE A-01) → COUNT →
  step count down to 20 → REPORT PROBLEM · COUNTED 20 → Less stock →
  counted 20 → SEND TO MANAGER. (b) Manager: INBOX → Problems → open →
  ACCEPT COUNT 20 → CONFIRM.
- **Expected on screen**: (a) toast `Sent. Carry on with the next line.`
  (b) card shows `Writes 20 onto A-01. Shortfall 4 is recorded.` → line
  shows ✓ 20.
- **Verify in DB**: `select rs.qty_on_hand, l.picked_qty, l.status from public.rack_stock rs join public.racks r on r.id=rs.rack_id join public.skus s on s.id=rs.sku_id join public.sheet_lines l on l.movement_id is not null and l.rack_id=rs.rack_id and l.sku_id=rs.sku_id where r.code='A-01' and s.barcode='8901030012341';`

## 12. Picker: rack full → change rack → new line for same picker

- **Login**: picker1 + manager (as scenario 11).
- **Steps**: (a) Picker: on the Parle-G line (→ A-02), scan A-02 →
  REPORT PROBLEM · COUNTED 48 → Rack full → SEND TO MANAGER. (b) Manager:
  INBOX → Problems → CHANGE RACK → pick B-12 → CONFIRM.
- **Expected on screen**: (b) consequence copy reads `…creates a new one on
  B-12…`; old line shows `→ moved to #4`; the sheet still belongs to
  picker1.
- **Verify in DB**: `select l.status, l.rack_code, l.replaced_by_line_id is not null as replaced from public.sheet_lines l join public.sheets s on s.id=l.sheet_id where s.number=(select number from public.sheets where type='in' and assigned_to=(select id from public.profiles where email='picker1@demo.local') order by created_at desc limit 1) order by l.position;`

## 13. Picker: fill level set → Racks shows colour

- **Login**: `picker1@demo.local`.
- **Steps**: Complete any remaining line with count equal to sheet qty →
  step 3 → tap `3 · High` → CONFIRM. Then manager: Home → Racks.
- **Expected on screen**: Confirmation toast `N on A-01 ✓`; Racks screen
  shows an orange dot next to the rack (fill 3 = orange).
- **Verify in DB**: `select code, fill_level from public.racks where fill_level > 0 order by code;`

## 14. IN completes → FM notified → Home Incoming drops to 0

- **Login**: `picker1@demo.local` + `fm@demo.local`.
- **Steps**: Picker finishes every line on the seed sheet (correct rack,
  right count, fill, confirm). FM: watch Home.
- **Expected on screen**: Picker: `All shelved` card. FM: bell increments;
  Home `Incoming · not shelved` row disappears (or shows 0).
- **Verify in DB**: `select status, (select count(*) from public.notifications where kind='sheet_completed' and user_id=(select id from public.profiles where email='fm@demo.local') and sheet_id=public.sheets.id) as fm_notified from public.sheets where type='in' and number=(select min(number) from public.sheets where type='in');`

## 15. Stock Out: rack squares show available; reserved appears on rack after add

- **Login**: `manager@demo.local`.
- **Steps**: First put stock on a rack (scenario 11 left 20 Tata Salt on
  A-01). Stock Out → tap Tata Salt → look at the A-01 square → tap it →
  ADD 10 units.
- **Expected on screen**: Square shows `20` (available) before; after ADD
  toast `Reserved 10 × Tata Salt 1kg on A-01 · OUT-…`; square detail reads
  `on hand 20 · res 10`.
- **Verify in DB**: `select qty_on_hand, qty_reserved, qty_available from public.v_stock_available v join public.racks r on r.id=v.rack_id join public.skus s on s.id=v.sku_id where r.code='A-01' and s.barcode='8901030012341';`

## 16. Stock Out: over-available refused with `Only N available`

- **Login**: `manager@demo.local`.
- **Steps**: On the OUT draft from scenario 15, Tata Salt on A-01 → try 15
  more (only 10 available).
- **Expected on screen**: Banner `Not added` with `Only 10 available on
  A-01`; no new line.
- **Verify in DB**: `select count(*) as lines from public.sheet_lines l join public.sheets s on s.id=l.sheet_id where s.type='out' and s.status='draft' and l.sku_name like 'Tata%';`

## 17. Two FMs same rack → no double reservation

- **Login**: script, or two devices as two FMs.
- **Steps**: `npm run race` with `RACK_CODE=A-01`, `BARCODE=8901030012341`
  (seed stock first). Or two devices: both FMs open Stock Out for the same
  SKU and tap ADD at the same time.
- **Expected on screen**: Race script prints 10 PASS rounds; exactly one FM
  succeeds per round.
- **Verify in DB**: `select qty_reserved <= qty_on_hand as invariant, qty_reserved from public.rack_stock rs join public.racks r on r.id=rs.rack_id join public.skus s on s.id=rs.sku_id where r.code='A-01' and s.barcode='8901030012341';`

## 18. Picker OUT → picked → Inbox At the desk → Received → completed

- **Login**: `picker1@demo.local` + `manager@demo.local`.
- **Steps**: (a) Manager: open the OUT draft from scenario 15 → DONE →
  ASSIGN PICKER → picker1. (b) Picker: My work → the OUT line → scan A-01
  → count 10 → CONFIRM. (c) Manager: INBOX → At the desk → RECEIVED.
- **Expected on screen**: (b) toast `10 on A-01 ✓`, sheet says `Take the
  trolley to the desk`. (c) RECEIVED → sheet completes.
- **Verify in DB**: `select s.status, (select count(*) from public.notifications where kind='sheet_picked' and sheet_id=s.id) as picked_notifs from public.sheets s where s.type='out' and s.status='completed' order by s.created_at desc limit 1;`

## 19. Cancel OUT draft releases reservation

- **Login**: `manager@demo.local`.
- **Steps**: Stock Out → Tata Salt → A-01 → ADD 5 → Close →
  RELEASE & CANCEL.
- **Expected on screen**: Action sheet says `OUT-… is holding 5 units
  reserved on 1 rack.`; after confirm, toast `OUT-… cancelled.`
- **Verify in DB**: `select qty_reserved from public.rack_stock rs join public.racks r on r.id=rs.rack_id join public.skus s on s.id=rs.sku_id where r.code='A-01' and s.barcode='8901030012341';`

## 20. Cancel refused after first line done

- **Login**: `picker1@demo.local` + `manager@demo.local`.
- **Steps**: Start an OUT sheet with one line, assign picker1, picker
  confirms it (line done), then manager opens Sheet Detail → CANCEL.
- **Expected on screen**: CANCEL button present but sheet shows caption `1
  line already moved stock`; confirming raises banner `Not cancelled` with
  `Cannot cancel: 1 lines already moved stock`.
- **Verify in DB**: `select status from public.sheets where type='out' and id=(select sheet_id from public.sheet_lines where status='done' order by confirmed_at desc limit 1);`

## 21. Reassign mid-sheet; old picker sees `taken back`

- **Login**: `manager@demo.local` + two picker devices.
- **Steps**: Open an in-progress sheet → REASSIGN → picker2.
- **Expected on screen**: Toast `IN-… → Picker Two`; picker1's My work
  returns to `Nothing yet` and their notification reads `IN-… was taken
  back`; picker2's My work shows the sheet with done lines still done.
- **Verify in DB**: `select number, assigned_to = (select id from public.profiles where email='picker2@demo.local') as now_p2 from public.sheets where status='in_progress' order by updated_at desc limit 1;`

## 22. Find Stock shows available/reserved/incoming and `arriving on IN-…`

- **Login**: `manager@demo.local` (or FM).
- **Steps**: (a) Find Stock → type `8901030012341`. (b) Then create an IN
  sheet with 12 Tata Salt → A-01 but leave it unassigned (open, not
  assigned) and re-search.
- **Expected on screen**: (a) row `A-01 · avail 20` (or current numbers)
  with `avail`/`res` parts. (b) Empty-state `Not on any rack yet. 12 units
  arriving on IN-000….`
- **Verify in DB**: `select r.code, v.qty_on_hand, v.qty_reserved, v.qty_available, (select sum(l.qty_units) from public.sheet_lines l join public.sheets s on s.id=l.sheet_id where s.type='in' and s.status in ('open','assigned','in_progress') and l.status='pending' and l.rack_id=v.rack_id and l.sku_id=v.sku_id) as incoming from public.v_stock_available v join public.racks r on r.id=v.rack_id join public.skus s on s.id=v.sku_id where s.barcode='8901030012341';`

## 23. Rack QR share renders and rotates

- **Login**: `manager@demo.local`.
- **Steps**: Racks → tap A-01 → QR LABEL → verify the card shows
  `ARR-RACK:` payload and rack code → SHARE / PRINT (iOS share sheet
  appears) → back → NEW CODE → confirm.
- **Expected on screen**: Label renders with the rack code and QR; share
  sheet opens; after NEW CODE toast `New label code for A-01.`; re-open
  the label and confirm it still renders.
- **Verify in DB**: `select code, qr_token from public.racks where code='A-01';` (token changes between two reads across a rotation).

## 24. SKU photo upload shows on picker card

- **Login**: `manager@demo.local` + `picker1@demo.local`.
- **Steps**: (a) Manager: Catalog → Tata Salt → EDIT (photo `+`) →
  ADD PHOTO → take or pick → SAVE. (b) Picker: pull to refresh My work.
- **Expected on screen**: (a) photo thumbnail on the SKU detail after save.
  (b) The picker card for Tata Salt shows the photo instead of the letter
  tile.
- **Verify in DB**: `select name, image_path from public.skus where barcode='8901030012341';`

## 25. Voice note records, uploads, plays in Inbox

- **Login**: `picker1@demo.local` + `manager@demo.local`.
- **Steps**: (a) Picker: My work → a line → scan rack → count mismatch →
  REPORT PROBLEM → Less stock → HOLD TO RECORD → speak → release →
  ▶ PLAY → SEND TO MANAGER. (b) Manager: INBOX → Problems → open →
  tap ▶ on the voice note.
- **Expected on screen**: (a) `RECORDING · 0:0X` while held; player after;
  toast `Sent. Carry on…`. (b) `▶ 0:0X` plays and flips to ■.
- **Verify in DB**: `select i.kind, i.voice_path is not null as has_voice, i.counted_qty from public.sheet_issues i where i.raised_by=(select id from public.profiles where email='picker1@demo.local') order by i.created_at desc limit 1;`

## 26. Notifications: bell count, tap routes correctly, mark all read

- **Login**: `manager@demo.local`.
- **Steps**: (a) Trigger any notification (e.g. raise an issue as picker1).
  (b) Manager: note the bell count on any live screen → tap it →
  Notifications opens → tap the row → app routes to the right screen
  (SheetDetail / Inbox). (c) Back → MARK ALL READ.
- **Expected on screen**: (b) bell badge equals unread count; tap routes
  per the SPEC §19 table; (c) badge disappears, all rows lose the dot.
- **Verify in DB**: `select kind, title, read_at is not null as read from public.notifications where user_id=(select id from public.profiles where email='manager@demo.local') order by created_at desc limit 5;`

---

## 27. Adjust stock (manager correction)

- **Login**: `manager@demo.local` (holds `undo_any`).
- **Steps**: (a) Racks → pick a rack with stock → tap a contents row → ADJUST.
  (b) Stepper to a new count (min = reserved), reason ≥ 3 chars, note the
  `Writes an adjustment of ±N. Reserved stock is untouched.` line → CONFIRM
  ADJUST → confirm alert → toast `Adjusted to N.`
- **Expected on screen**: on-hand becomes the new count; reserved unchanged;
  History shows an `ADJ` row with `+`/`−` from before/after; MoveDetail shows
  type `Adjust` with the reason.
- **Verify in DB**: `select type, qty, qty_before, qty_after, note from public.movements where type='adjust' order by created_at desc limit 3;`
  Refusals: `select public.adjust_stock(<rack>, <sku>, 1, 'oops under reserved');`
  → `Cannot go below N reserved units on <rack>`.

## 28. Disabled account

- **Setup**: admin disables a picker (`Users → picker → disable`).
- **Steps**: (a) Sign out. (b) Sign in as the disabled picker.
- **Expected on screen**: Login shows `This account is disabled. Ask admin.`
  (also after a mid-session disable surfaces as `Not signed in` → sign-out →
  the same message).
- **Verify in DB**: `select active from public.profiles where email='<picker>';`
  → `false`.

## 29. Update-required gate

- **Setup**: `update public.app_config set min_version='9.9.9', notice='Please update Tayari.' where godown_id='<id>';`
- **Steps**: (a) Foreground the app (Home). (b) Note the full-screen
  `Update required` (20pt) + notice text + RELOAD, no navigator.
  (c) Restore `min_version` to `2.0.0` → RELOAD → Home returns.
- **Expected on screen**: (b) no tab/home reachable while gated.
- **Verify in DB**: `select min_version, notice from public.app_config;`

## 30. Telugu picker

- **Login**: picker.
- **Steps**: (a) Settings → Language → తెలుగు. (b) Back → My work:
  chrome in Telugu, item names / rack codes / numbers unchanged.
  (c) Open a line → rack/count/fill steps in Telugu. (d) Problem panel in
  Telugu. (e) Switch back to English.
- **Expected on screen**: every picker chrome string translated; no item
  name, rack code, number or sheet number translated; reload pill and bell
  count ≥ 13pt; Field labels 14pt.
- **Verify**: `grep -rn "fontSize: 1[0-2]\b" src/screens/picker src/ui/picker`
  → 0 lines.

## 31. Stale draft flag

- **Setup**: a draft (or unassigned open) sheet older than 4 h holding stock.
- **Steps**: (a) Home → look for `N stale sheets holding stock`.
  (b) Sheets board → STALE tag on the sheet. (c) SheetDetail → STALE tag.
- **Expected on screen**: counts and tags agree; nothing auto-cancelled.
- **Verify in DB**: `select number, status, created_at from public.sheets where status in ('draft','open') and created_at < now() - interval '4 hours';`

## 32. Privacy (picker cannot read emails)

- **Login**: picker (only `pick_sheet`).
- **Steps**: (a) Use the app normally (Home, My work, Notifications).
  (b) No screen shows another user's email.
- **Expected on screen**: people lists show names only; own Profile row shows
  own email.
- **Verify in DB** (as the picker role): `select count(*) from public.profiles;`
  → 1 (own row); `select count(*) from public.v_people;` → all godown names.
  See `supabase/verify/008_verify.sql` EXPECTED comments.

---

## Fix-up log

| Scenario | What happened | Screenshot name |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |
| 4 | | |
| 5 | | |
| 6 | | |
| 7 | | |
| 8 | | |
| 9 | | |
| 10 | | |
| 11 | | |
| 12 | | |
| 13 | | |
| 14 | | |
| 15 | | |
| 16 | | |
| 17 | | |
| 18 | | |
| 19 | | |
| 20 | | |
| 21 | | |
| 22 | | |
| 23 | | |
| 24 | | |
| 25 | | |
| 26 | | |
| 27 | | |
| 28 | | |
| 29 | | |
| 30 | | |
| 31 | | |
| 32 | | |
