# InWhen — Product Spec v2 (Sheets)

## 1. One paragraph
A godown runs on sheets. A Floor Manager receives goods and writes an Inward Sheet (what arrived, how many, which rack each line goes to) or writes an Outward Sheet (what must leave, from which racks). The sheet is assigned to exactly one Picker. The Picker walks to each rack, scans the rack's QR, counts the goods, confirms the line. Stock moves at that confirmation and nowhere else. Outward sheets get one more step: the Floor Manager confirms receipt of the trolley. Nothing is ever deleted; sheets, lines, issues and movements are permanent records.

## 2. Roles and permissions
Permissions are the truth; roles are templates that pre-tick permissions. Admin can retick anything per user. Existing keys: stock_in, stock_out, find_stock, view_history, create_sku, edit_sku, create_rack, edit_rack, archive_rack, undo_own, undo_any, manage_users, manage_permissions. New keys: create_sheet, assign_sheet, pick_sheet, confirm_receipt, approve_catalog, resolve_issue, request_catalog.

| Template | Ticks |
|---|---|
| Admin | every key, always, display-only |
| Manager | every key except manage_permissions and pick_sheet |
| Floor Manager | create_sheet, assign_sheet, confirm_receipt, resolve_issue, request_catalog, find_stock |
| Picker | pick_sheet |
| Custom | none until Admin ticks |
| Supervisor, Floor (legacy) | unchanged; existing users on these templates are migrated: supervisor → manager, floor → floor_manager, and they receive the new keys their new template grants; their existing ticks are not touched |

Manager has everything the Floor Manager has and can act in the Floor Manager's place at any step. Assignable pickers = active users with an explicit pick_sheet tick, never Admin. Admin may tick pick_sheet on a Manager to make them assignable. Floor Manager's Home shows only: Stock In, Stock Out, Sheets board, Find Stock, Catalog (read-only), Inbox, Settings. Picker's Home is one screen: the sheet assigned to them, or "Nothing assigned."

## 3. Entities and numbering
- Sheet: type in|out, number IN-0001 / OUT-0001 per godown (monotonic, never reused, cancelled numbers stay consumed), status, created_by, assigned_to (one picker or null), timestamps.
- Sheet line: one SKU, one rack, qty_units, pack_mode, pack_qty, box_count, status, picked_qty, movement_id. A sheet has many lines across many SKUs and racks.
- Sheet issue: raised by the picker on a line; kind, note, voice note path, counted_qty; resolved by FM/Manager with a resolution.
- Sheet event: append-only log of every transition on a sheet (who, what, when).
- Catalog request: FM asks Manager/Admin to create a SKU (barcode, name, sku_code, pack_qty). Pending → approved (creates SKU) | rejected (reason).
- Notification: per-user in-app row; read_at.
- Device token: FCM token per user per device (Android first).

## 4. Stock In flow
1. FM taps Stock In. Screen shows catalog list + search + scanner.
2. FM scans a box. Known barcode → line editor: units OR boxes × units-per-box (both manual, pre-filled from catalog pack_qty, editable), pick target rack. Save line → sheet is created in DB as `draft` on the FIRST line; later lines append. Killing the app loses nothing.
3. Unknown barcode → FM cannot add a line for it. FM taps "Request item": barcode (auto), name, SKU code, units per box. Request goes to Manager/Admin. FM may continue with other known boxes. That barcode stays blocked until approved.
4. FM taps Done → sheet `draft` → `open`. It appears on the Sheets board as unassigned.
5. FM (or Manager) assigns it to a free Picker → `assigned`. Picker is notified. A picker with an active sheet cannot be assigned; the UI refuses and names the sheet they are on.
6. Picker opens the sheet. For each line: walks to the rack, scans the rack QR. Wrong rack → refused, shows the expected rack code. Correct rack → line unlocks. Picker counts, enters the count. Count equals sheet qty → picker sets the rack fill level (one tap, pre-selected to current) → confirm. Stock moves now: `rack_stock.qty_on_hand += qty`, one `movements` row type `in`, line `done`, sheet `in_progress` on first confirm.
7. Count differs → picker escalates (kind short_stock or other, counted_qty, optional voice note). Line `escalated`. Other lines continue.
8. All lines done or cancelled → sheet `completed`. Creator is notified. Picker is free.

## 5. Stock Out flow
1. FM/Manager taps Stock Out. Search or scan an item → screen shows every rack holding it as squares: rack code, available qty, fill colour (green/orange/red from fill_level).
2. FM taps a rack square → enters units or boxes to take from that rack. Available = on_hand − reserved. Cannot exceed available. One item may pull from several racks (several lines).
3. First saved line creates the sheet as `draft` and RESERVES the quantity on that rack (`rack_stock.qty_reserved += qty`). Reservation is what stops two FMs selling the same box.
4. Done → `open` → assign → `assigned`, same as inward.
5. Picker: scan rack QR → count → confirm. Stock moves now: `qty_on_hand −= qty`, `qty_reserved −= qty`, one `movements` row type `out`, line `done`.
6. All lines done or cancelled → sheet `picked`. Picker is free. Picker brings the trolley to the FM.
7. FM or Manager taps Received → `completed`. This closes the sheet; it does not move stock.

## 6. State machines
Sheet: draft → open → assigned → in_progress → completed (IN) | picked → completed (OUT). Any non-terminal state → cancelled, EXCEPT once any line is `done` — then cancel is refused for both IN and OUT (goods already moved). Reassign is allowed in assigned and in_progress: assigned_to changes to another free picker, done lines stay done, pending lines go to the new picker, both pickers notified.
Line: pending → done | escalated | cancelled | backlogged. escalated → pending (sent back) | done (count accepted) | cancelled (dismissed or rack changed; a replacement line is created and linked via replaced_by_line_id) | backlogged (to backlog; §21). A `backlogged` line is not open: a sheet whose only non-done lines are backlogged completes normally, with `backlogged_lines`/`backlogged_units` on the completion event and notification.
Draft sheets are visible only to their creator and to Managers/Admin.

## 7. Write points and invariants
- `rack_stock.qty_on_hand` changes only inside the line-confirm RPC and the accept-count resolution RPC. Both write exactly one `movements` row with sheet_id and sheet_line_id. A line cut from the desk backlog writes a second `backlog_out` row in the same call, recording the desk outflow (desk remaining before/after, `rack_code` `DESK`).
- Desk remaining for a backlog item = `qty_units` − non-cancelled backlog lines − written-off quantities. The item's `qty_units` never changes; cancelling a backlog line returns its units to remaining.
- `rack_stock.qty_reserved` changes only on: OUT line create (+), OUT line cancel/rack-change (−/move), OUT line confirm (−), OUT accept-count (− full reserved amount, even when picked_qty is smaller).
- Invariant enforced by CHECK: 0 ≤ qty_reserved ≤ qty_on_hand.
- Available (shown everywhere the UI shows a number for stock out) = qty_on_hand − qty_reserved.
- Incoming (shown on Home as "Incoming · not shelved" and in Find Stock as "arriving at B-12 · IN-0042") = sum of qty_units of `pending` lines on IN sheets in open/assigned/in_progress.
- Sheet counters line_count and unit_count are maintained by the RPCs, never by the app.

## 8. Escalations and resolutions
Picker raises an issue on a line with kind ∈ {rack_full, short_stock, wrong_item, damaged, other}, optional text note, optional voice note (Storage path), optional counted_qty. FM/Manager (resolve_issue) resolves with exactly one of:
- accepted_count: line confirmed with picked_qty = counted_qty; movement written for that number; for OUT the whole line reservation is released; shortfall is recorded on the issue.
- rack_changed: original line cancelled; a new pending line is created on the new rack with the same SKU/qty (OUT: reservation released on old rack and taken on new rack, must fit available); same picker; picker notified.
- sent_back: issue resolved, line returns to pending, picker retries.
- dismissed: line cancelled (OUT: reservation released). Sheet completes/picks if that was the last open line.
- to_backlog (IN sheets only): line → `backlogged`; a `backlog_items` row is inserted (`awaiting_desk`, qty = counted or line qty); the picker is told to bring the units to the desk; the sheet completes if that was the last open line. See §21.

## 9. Catalog requests
Request fields: barcode, name, sku_code (optional, defaults to barcode uppercased), pack_qty (≥1), note. One pending request per barcode per godown. Manager/Admin with approve_catalog may edit any field then Approve → SKU is created in the same transaction, request → approved, created_sku_id set, requester notified. Reject requires a reason; requester notified. Photos are added by Manager/Admin on the SKU afterwards or during approval (Prompt 10).

## 10. Rack QR and fill level
- Every rack has `qr_token uuid` (not the rack id, so a leaked label can be rotated). QR payload string: `INW-RACK:<qr_token>`. The scanner treats any code starting with `INW-RACK:` as a rack, everything else as an item barcode.
- `fill_level smallint 0–4` = Empty, Low, Half, High, Full. Set by the picker on every line confirm (pre-selected to current) and by Manager/Admin on Rack Detail. Colour: 0–1 green, 2–3 orange, 4 red. No capacity numbers anywhere; box sizes change, eyes don't.

## 11. Notifications
| Event | Recipient | Kind |
|---|---|---|
| Sheet assigned to picker | that picker | sheet_assigned |
| Sheet reassigned | old picker and new picker | sheet_reassigned |
| Sheet cancelled while assigned | that picker | sheet_cancelled |
| IN sheet completed | sheet creator | sheet_completed |
| OUT sheet picked (awaiting receipt) | sheet creator + all users with confirm_receipt | sheet_picked |
| Line escalated | sheet creator + all users with resolve_issue | line_escalated |
| Issue resolved | the picker assigned to the sheet | issue_resolved |
| Catalog request created | all users with approve_catalog | catalog_request |
| Catalog request approved / rejected | requester | catalog_approved / catalog_rejected |
| Line sent to backlog | the picker assigned to the sheet | line_backlogged |
| Backlog item received at desk | the source sheet creator (unless they received it) | backlog_received |
| Backlog line re-shelved | the item's receiver | backlog_reissued |

## 12. Sync model
No Realtime subscriptions. Every list screen refreshes on focus, on app foreground, and on a 20-second interval while focused. Push: Android via FCM in Prompt 11 (Edge Function fired by a DB trigger on `notifications` insert). iOS push deferred. In-app notification centre always works without push.

## 13. Picker UX rules
Pickers are not comfortable with apps. Rules: one sheet, one screen. Item photo first, name second. Rack code ≥ 40pt, quantities ≥ 28pt. The only actions are: scan rack, enter count (big stepper), tap fill level, confirm, or "Problem" (five icon buttons + hold-to-record voice). No free text required anywhere. Scanning the item's own barcode at the rack is offered as a verify step and turns the line green; it is not mandatory.

## 14. Media
Supabase Storage buckets: `sku-photos` (public read; write by create_sku/edit_sku/approve_catalog), `voice-notes` (private; write by pick_sheet, read by resolve_issue or the uploader). Object paths are `<godown_id>/<entity_id>/<filename>` so RLS can check the godown folder.

## 15. Retired
Direct scan-to-stock writes, `scan_sessions` as the unit of work, session undo. `scan_sessions` table stays (history) but nothing new writes to it. `undo_own`/`undo_any` keys remain in the enum, unused by new flows.

## 16. Glossary
Godown = warehouse. Rack = a shelf unit with a code like B-12. Sheet = a work order for a picker. Line = one SKU on one rack within a sheet. Pick = the picker's physical execution of a line. Received = FM's acknowledgement that an outward trolley arrived.

## 17. Schema map (this prompt)
Every table, view, and RPC created in `004_enums.sql` / `005_sheets.sql`, and the SPEC section that justifies it. Later prompts implement the RPCs that write through these tables; this prompt only creates the storage, read paths, and internal helpers.

| Object | Kind | Justifies SPEC section |
|---|---|---|
| `sheet_counters` | table | §3 numbering (IN-0001 / OUT-0001 per godown, monotonic, never reused) + §7 counters maintained by RPCs |
| `sheets` | table | §3 Sheet entity + §6 sheet state machine + §4 steps 2/4/5 + §5 steps 3/4/6/7 |
| `sheet_lines` | table | §3 Sheet line entity + §6 line state machine + §4 step 6 + §5 steps 2/5 + §8 rack_changed replacement link (`replaced_by_line_id`) |
| `sheet_issues` | table | §3 Sheet issue entity + §8 escalations and resolutions (kind, note, voice path, counted_qty, resolution) |
| `sheet_events` | table | §3 Sheet event entity (append-only who/what/when log of every transition) |
| `catalog_requests` | table | §3 Catalog request entity + §9 catalog requests (pending → approved/rejected, one pending per barcode) |
| `notifications` | table | §3 Notification entity + §11 notification matrix (all kinds, per-user rows, read_at) |
| `device_tokens` | table | §3 Device token entity + §12 push via FCM (Android first; Edge Function reads tokens per user) |
| `v_stock_available` | view | §7 Available = qty_on_hand − qty_reserved + §5 steps 1/2 (rack squares show available) |
| `v_incoming` | view | §7 Incoming definition (pending IN lines in open/assigned/in_progress) shown on Home + Find Stock |
| `v_picker_status` | view | §4 step 5 (a picker with an active sheet cannot be assigned; UI names the sheet they are on) + §6 reassign rule |
| `next_sheet_number()` | helper RPC (internal) | §3 numbering (monotonic per godown per type via `sheet_counters`) |
| `is_picker_free()` | helper RPC (internal) | §4 step 5 + §6 reassign (picker free = no sheet in assigned/in_progress) |
| `notify_user()` | helper RPC (internal) | §11 notifications (single per-user insert used by all sheet RPCs in Prompt 2) |
| `notify_perm_holders()` | helper RPC (internal) | §11 fan-out rows (sheet_picked, line_escalated, catalog_request to every holder of a permission) |
| `log_sheet_event()` | helper RPC (internal) | §3 Sheet event entity (every transition logged by the Prompt 2 RPCs) |
| `can_see_all_sheets()` | RLS helper RPC (internal) | §6 draft visibility (creator vs Managers/Admin) + Sheets board scoping |
| `template_permissions()` | replaced helper RPC | §2 role/permission matrix (manager, floor_manager, picker templates; legacy supervisor/floor unchanged) |
| `sku-photos` bucket | storage | §14 media (public read SKU photos) + §9 photos on SKU |
| `voice-notes` bucket | storage | §14 media (private picker voice notes) + §8 escalation voice note + §13 hold-to-record |
| Column `rack_stock.qty_reserved` | column | §5 step 3 + §7 reservation write points + CHECK invariant |
| Column `racks.qr_token` | column | §10 rack QR (`INW-RACK:<qr_token>`, rotatable, not the rack id) |
| Column `racks.fill_level` (+ `fill_updated_at`, `fill_updated_by`) | columns | §10 fill level 0–4 + colours + §4 step 6 picker sets fill on confirm |
| Column `skus.image_path` | column | §13 item photo first + §14 `sku-photos` object path |
| Columns `movements.sheet_id`, `movements.sheet_line_id` | columns | §7 every stock change produces exactly one movements row through an RPC; sheets are a layer above movements |

## 18. RPC contract
One row per public RPC in `006_rpcs.sql`. Prompt 3 builds the store from this table alone. Every RPC starts with the signed-in + active check (`Not signed in`) and then its permission check (`Missing <key>`). Every stock change writes exactly one `movements` row with `sheet_id`, `sheet_line_id`, snapshots, `session_id = null`, `note = '<number> · line <position>'`. `rack_stock` two-column updates happen in one statement. Nothing is ever deleted by an RPC except the caller's own device-token row. Internal helpers `finalize_sheet_if_done()` and `assert_assignable_picker()` are revoked from `public, authenticated` and have no rows here.

| RPC (signature) | Permission | Preconditions | Effects | Every error it can raise |
|---|---|---|---|---|
| `create_sheet(p_type, p_note='')` → sheets | `create_sheet` | — | Inserts `draft` sheet, number from `next_sheet_number`; event `created` | `Not signed in` · `Missing create_sheet` |
| `add_sheet_line(p_sheet, p_sku, p_rack, p_qty_units, p_pack_mode, p_pack_qty, p_box_count)` → sheet_lines | `create_sheet` | Caller is `created_by` or holds `manage_users`/`approve_catalog`; sheet `draft`/`open`; sku + rack in godown, rack not archived; qty ≥ 1; pack math holds; OUT: available ≥ qty | Merges into matching `pending` line (same sku/rack/pack_mode/pack_qty) or inserts at `max(position)+1` with snapshots; OUT reserves qty; recounts `line_count`/`unit_count` (pending only); event `line_added {merged}` | `Not signed in` · `Missing create_sheet` · `Unknown sheet` · `Only <creator> can edit this sheet` · `Cannot add lines: sheet is <status>` · `Unknown item` · `Unknown rack` · `Quantity must be at least 1` · `Units per box must be at least 1` · `Box count must be at least 1` · `Boxes × units per box must equal total units` · `Only <avail> available on <code>` |
| `remove_sheet_line(p_line)` → sheet_lines | `create_sheet` | Caller rule (as above); sheet `draft`/`open`; line `pending` | Line → `cancelled`; OUT releases reservation; recount; event `line_removed` | `Not signed in` · `Missing create_sheet` · `Unknown line` · `Unknown sheet` · `Only <creator> can edit this sheet` · `Cannot remove lines: sheet is <status>` · `Line already <status>` |
| `open_sheet(p_sheet)` → sheets | `create_sheet` | Caller rule; sheet `draft`; ≥ 1 pending line | Sheet → `open`; event `opened` | `Not signed in` · `Missing create_sheet` · `Unknown sheet` · `Only <creator> can edit this sheet` · `Sheet is already <status>` · `Add at least one line` |
| `assign_sheet(p_sheet, p_picker)` → sheets | `assign_sheet` | Sheet `open`; picker passes `assert_assignable_picker` | `assigned_to/by/at` set, → `assigned`; notifies picker `sheet_assigned` (title `New sheet: <NUM>`, body `<N> lines · <U> units · <rack>[…]`); event `assigned` | `Not signed in` · `Missing assign_sheet` · `Unknown sheet` · `Open the sheet first` · `Already assigned to <name>` · `Sheet is <status>` (non-open, non-draft, unassigned — defensive) · `<name> is not a picker` · `Unknown picker` · `<name> is already on <number>` |
| `reassign_sheet(p_sheet, p_picker)` → sheets | `assign_sheet` | Sheet `assigned`/`in_progress`; new picker ≠ current; new passes `assert_assignable_picker` | Retargets `assigned_to/by/at`; notifies old picker `sheet_reassigned` (`<NUM> was moved to <new>`) and new picker `sheet_assigned`; event `reassigned {from, to}` | `Not signed in` · `Missing assign_sheet` · `Unknown sheet` · `Cannot reassign: sheet is <status>` · `Already assigned to <name>` · picker errors (as above) |
| `unassign_sheet(p_sheet)` → sheets | `assign_sheet` | Sheet `assigned`/`in_progress` | → `open`, clears `assigned_to/by/at`; notifies old picker `sheet_reassigned` (`<NUM> was taken back`); event `reassigned {to: null}` | `Not signed in` · `Missing assign_sheet` · `Unknown sheet` · `Cannot unassign: sheet is <status>` |
| `cancel_sheet(p_sheet, p_reason)` → sheets | `create_sheet` or `assign_sheet` | Sheet not `completed`/`cancelled`; reason non-empty; zero `done` lines | All `pending`/`escalated` lines → `cancelled`; OUT releases each reservation; open issues on them → `resolved`/`dismissed` (`Sheet cancelled`); → `cancelled` with by/at/reason; counters zeroed; notifies assigned picker `sheet_cancelled` if any; event `cancelled` | `Not signed in` · `Missing assign_sheet` · `Unknown sheet` · `Sheet is already <status>` · `Reason is required` · `Cannot cancel: <n> lines already moved stock` |
| `confirm_receipt(p_sheet)` → sheets | `confirm_receipt` | Sheet is OUT and `picked` | → `completed` with by/at; event `completed`; no stock change, no notification | `Not signed in` · `Missing confirm_receipt` · `Unknown sheet` · `Nothing to receive: sheet is <status>` |
| `confirm_line(p_line, p_rack_token, p_counted_qty, p_fill_level, p_item_barcode=null)` → sheet_lines | `pick_sheet` | Sheet assigned to caller, `assigned`/`in_progress`; line `pending`; token = rack `qr_token`; item barcode matches when given; count = line qty; fill 0–4; OUT: on_hand and reserved cover qty | IN `on_hand += qty` / OUT `on_hand −= qty, reserved −= qty` (one statement) + exactly one movement; line → `done` (`picked_qty`, by/at, `movement_id`); rack fill set; sheet `assigned` → `in_progress` + `started_at`; event `line_confirmed`; touches `last_seen_at`; then `finalize_sheet_if_done` | `Not signed in` · `Missing pick_sheet` · `Unknown line` · `Unknown sheet` · `This sheet is not yours` · `Sheet is <status>` · `Line already <status>` · `Wrong rack. Go to <code>` · `Wrong item. This is not <name>` · `Count mismatch: sheet says <q>, you counted <c>. Raise a problem instead` · `Pick a fill level` · `Stock changed under you: only <on> on <code>` |
| `raise_issue(p_line, p_kind, p_note='', p_voice_path=null, p_counted_qty=null)` → sheet_issues | `pick_sheet` | Sheet assigned to caller, `assigned`/`in_progress`; line `pending`; no open issue on line | Line → `escalated`; sheet `assigned` → `in_progress`; issue row; event `line_escalated`; notifies creator + every `resolve_issue` holder `line_escalated` (title `Problem on <NUM>`); touches `last_seen_at` | `Not signed in` · `Missing pick_sheet` · `Unknown line` · `Unknown sheet` · `This sheet is not yours` · `Sheet is <status>` · `Line already <status>` · `Already raised` · `Count cannot be negative` |
| `resolve_issue(p_issue, p_resolution, p_new_rack=null, p_note='', p_fill_level=null)` → sheet_issues | `resolve_issue` | Issue `open`; line `escalated` | `accepted_count`: confirm with `picked_qty = counted_qty` (0 → cancel, no movement), OUT releases full line reservation, shortfall appended to note; `rack_changed`: old line cancelled + replacement pending line linked via `replaced_by_line_id` (OUT reservation moves, availability checked), counters recounted; `sent_back`: line → `pending`; `dismissed`: line → `cancelled` (+ OUT release). `to_backlog` (IN only): line → `backlogged`, `backlog_items` row inserted (`awaiting_desk`, qty = counted or line qty), event `line_backlogged`, assigned picker notified `line_backlogged`, counters recounted (pending only). All: issue → `resolved`; event `issue_resolved`; notifies assigned picker `issue_resolved` (title `<NUM>: <label>`, except `to_backlog`, which notifies `line_backlogged` instead); touches `last_seen_at`; then `finalize_sheet_if_done` | `Not signed in` · `Missing resolve_issue` · `Unknown issue` · `Unknown sheet` · `Issue already <status>` · `Line is <status>` · `No count on this issue` · `Cannot take more than the sheet asked` · `Pick a fill level` · `Stock changed under you: only <on> on <code>` · `Pick a new rack` · `Unknown rack` · `Pick a different rack` · `Only <avail> available on <code>` · `Only IN sheets can use the desk backlog` (`to_backlog` on OUT) · `Quantity must be at least 1` (`to_backlog` with zero qty) · `Unknown resolution` (defensive; resolution is an enum) |
| `request_catalog_item(p_barcode, p_name, p_sku_code=null, p_pack_qty=1, p_note='')` → catalog_requests | `request_catalog` or `create_sku` | Barcode + name non-empty; pack ≥ 1; barcode not in `skus`; no pending request for barcode | `sku_code` defaults to barcode uppercased; inserts `pending` request; notifies every `approve_catalog` holder `catalog_request` | `Not signed in` · `Missing request_catalog` · `Barcode is required` · `Name is required` · `Units per box must be at least 1` · `Already in catalog as <name>` · `Already requested by <name>` |
| `approve_catalog_request(p_request, p_name=null, p_sku_code=null, p_pack_qty=null)` → skus | `approve_catalog` | Request `pending`; barcode + sku_code unique in godown | Nulls keep requested values; inserts SKU (`created_by` = approver); request → `approved` + `reviewed_by/at` + `created_sku_id`; notifies requester `catalog_approved` | `Not signed in` · `Missing approve_catalog` · `Unknown request` · `Request already <status>` · `Name is required` · `Units per box must be at least 1` · `Already in catalog as <name>` · `That SKU code already exists` |
| `reject_catalog_request(p_request, p_reason)` → catalog_requests | `approve_catalog` | Request `pending`; reason non-empty | → `rejected` + `reject_reason` + `reviewed_by/at`; notifies requester `catalog_rejected` (reason as body) | `Not signed in` · `Missing approve_catalog` · `Unknown request` · `Request already <status>` · `Reason is required` |
| `receive_backlog(p_item)` → backlog_items | `create_sheet` or `resolve_issue` | Item in godown, status `awaiting_desk` | Item → `held` + `received_by/at`; one `movements` row type `backlog_in` (`qty` = item qty, `qty_before` 0, `qty_after` item qty, `rack_id` null, `rack_code` `DESK`, `sheet_id`/`sheet_line_id` = source sheet/line, note `<number> · line <n> · to desk`); event `backlog_received` on the source sheet; notifies the source sheet creator `backlog_received` unless they received it | `Not signed in` · `Missing resolve_issue` · `Unknown item` · `Backlog item is already <status>` · `Unknown sheet` · `Unknown line` (defensive; sources are restrict-linked) |
| `add_backlog_line(p_sheet, p_item, p_rack, p_qty_units)` → sheet_lines | `create_sheet` | Sheet is a `draft`/`open` IN sheet the caller may edit; item in godown, status `held`; rack in godown, not archived, linked to the SKU or overridden for the sheet; qty ≥ 1 and ≤ desk remaining | Inserts a `pending` line (`backlog_item_id` = item, `pack_mode` false, `pack_qty` from the SKU; no merge); the item's `qty_units` never changes; recounts `line_count`/`unit_count` (pending only); event `line_from_backlog` | `Not signed in` · `Missing create_sheet` · `Unknown sheet` · `Only IN sheets can use the desk backlog` (OUT sheet) · `Only <creator> can edit this sheet` · `Cannot change lines: sheet is <status>` · `Unknown item` · `Backlog item is already <status>` · `Unknown rack` · `<item> is not linked to <rack>` · `Quantity must be at least 1` · `Only <remaining> units left at the desk` |
| `write_off_backlog(p_item, p_qty, p_reason)` → backlog_items | `undo_any` | Item in godown, status `awaiting_desk`/`held`; qty ≥ 1 and ≤ desk remaining; reason ≥ 3 chars | One `movements` row type `backlog_out` (`rack_id` null, `rack_code` `DESK`, note `Write-off: <reason>`, before/after = desk remaining before/after); item → `written_off` + by/at/reason when remaining hits 0 | `Not signed in` · `Missing undo_any` · `Reason is required` · `Quantity must be at least 1` · `Unknown item` · `Backlog item is already <status>` · `Only <remaining> units left at the desk` |
| `set_rack_fill(p_rack, p_level)` → racks | `edit_rack` | Rack in godown, not archived; level 0–4 | Sets `fill_level`, `fill_updated_at/by` | `Not signed in` · `Missing edit_rack` · `Unknown rack` · `Fill level must be 0 to 4` |
| `rotate_rack_qr(p_rack)` → racks | `edit_rack` | Rack in godown, not archived | `qr_token = gen_random_uuid()` (old labels die) | `Not signed in` · `Missing edit_rack` · `Unknown rack` |
| `mark_notifications_read(p_ids=null)` → integer | — (own rows only) | Signed in | Sets `read_at = now()` on caller's unread rows (all, or the given ids); returns count | `Not signed in` |
| `register_device_token(p_token, p_platform)` → void | — (own row) | Token non-empty; platform `android`/`ios` | Upserts `(token, godown_id, user_id, platform, updated_at)` | `Not signed in` · `Token is required` · `Platform must be android or ios` |
| `unregister_device_token(p_token)` → void | — (own row) | Signed in | Deletes the caller's row for that token, if any | `Not signed in` |
| `adjust_stock(p_rack, p_sku, p_new_qty, p_reason)` → movements | `undo_any` | Rack + SKU in godown, rack not archived; `p_new_qty ≥ 0`; `p_new_qty ≥ qty_reserved`; `p_new_qty ≠ qty_on_hand`; reason ≥ 3 chars | Locks `rack_stock` (insert-if-missing first); sets `qty_on_hand = p_new_qty`; writes one `movements` row type `adjust`, `qty = |delta|`, `qty_before/after`, `note = 'Adjust: <reason>'`, `session_id = null`, `sheet_id = null`, actor snapshots | `Not signed in` · `Missing undo_any` · `Unknown rack` · `Unknown item` · `Count cannot be negative` · `Cannot go below N reserved units on <rack>` · `Nothing to change` · `Reason is required` |

## 19. Push

Six-link chain: `notifications` row → DB webhook → Edge Function
(`supabase/functions/push`) → FCM HTTP v1 → device → tap handling.
Polling (§12) stays the source of truth; push is additive, Android first.

Data payload on every push (all strings): `kind`, `sheetId`, `lineId`,
`issueId`, `requestId` (empty when absent). Android uses channel
`inwhen-default`, high priority. Stale tokens (`UNREGISTERED`,
`INVALID_ARGUMENT`) are deleted server-side.

Routing table (shared by the in-app centre and push taps):

| kind | picker | staff |
|---|---|---|
| `sheet_assigned`, `sheet_reassigned`, `sheet_cancelled`, `sheet_completed`, `sheet_picked`, `issue_resolved` | `PickerHome`, or `PickerLine` when the sheet is mine and the line is pending | `SheetDetail {sheetId}` |
| `line_escalated` | `PickerHome` (stack has no Inbox) | `Inbox {issueId}` |
| `catalog_request` | `PickerHome` (stack has no Inbox) | `Inbox {requestId}` |
| `catalog_approved`, `catalog_rejected` | `PickerHome` (stack has no Sku) | `Sku {code}` if the SKU exists, else `Catalog` |
| `rack_request` | `PickerHome` (stack has no Inbox) | `Inbox {rackRequestId, tab: racks}` |
| `rack_request_approved`, `rack_request_rejected` | `PickerHome` | `StockIn {sheetId}` when the request was one-time, else `Sku {code}` (§20) |
| `line_backlogged` | `PickerHome` | `Backlog` (only the assigned picker is notified) |
| `backlog_received` | `PickerHome` (stack has no Backlog) | `Backlog` |
| `backlog_reissued` | `PickerHome` (stack has no SheetDetail) | `SheetDetail {sheetId}` of the reissued sheet |

iOS: in-app centre only until APNs is set up. The Firebase packages are
excluded from the iOS build (`react-native.config.js`).

## 20. Rack binding

A SKU is **linked** to racks (`sku_racks`), and an inward sheet line may
only name a rack that is linked to its item or carries a one-time
`sku_rack_overrides` row for that sheet. Both rules live server-side
(`add_sheet_line`, `resolve_issue`'s `rack_changed` branch); the client
offers exactly the same set, so an FM can never spend a scan on a rack
the server will refuse (`RACK_NOT_LINKED`, detail `{rack, item}`).

Write points: `create_sku` and `approve_catalog_request` take the first
rack set with the item (`RACKS_REQUIRED` on none); `set_sku_racks`
(`edit_sku`) replaces the set wholesale and writes a `sku_rack_audit`
row. Direct `insert` on `skus` is revoked — creation goes through the RPC.

Escape hatch: `request_rack` (`request_rack`, FM+) opens a
`rack_requests` row with a reason, a scope (`one_time` needs a draft/open
sheet, else `permanent`), and an optional proposed rack that must not
already be linked. One pending request per (item, sheet) and one pending
permanent request per item. `approve_rack_request` (`allocate_rack`)
writes the link (permanent) or the sheet override (one_time);
`reject_rack_request` carries a reason. Rows are never deleted. The
deciders see the queue on the Inbox **Racks** tab; requesters get
`rack_request` / `rack_request_approved` / `rack_request_rejected`
notifications, routed to the Inbox queue or back to the sheet/item.

Routing for the three kinds: `rack_request` → Inbox `{rackRequestId}`;
approved/rejected → `StockIn {sheetId}` when the request was one-time,
else `Sku {code}`. The request id travels in the notification `params`.

## 21. Backlog

When a rack cannot take the units (typically `rack_full`), the FM resolves
the problem **to backlog** instead of shelving: the picker brings the units
to the desk, and the desk re-issues them onto later inward sheets.

- `resolve_issue(..., 'to_backlog')` is IN-only (`BACKLOG_IN_ONLY` on OUT).
  The line → `backlogged`; a `backlog_items` row is inserted with status
  `awaiting_desk` and qty = the issue's counted qty, or the line qty when no
  count was entered. Event `line_backlogged`; the assigned picker is
  notified `line_backlogged` (`{item, qty, number}`); sheet counters recount
  pending lines only, so the backlogged line leaves `unit_count`. A sheet
  whose only non-done lines are backlogged completes normally (§6).
- The desk queue (`v_backlog`) shows every item with desk remaining, the
  source sheet number and the receiver name. Desk remaining = `qty_units`
  minus the qty of non-cancelled lines cut from the item minus written-off
  quantities. The item's `qty_units` is never mutated; cancelling a backlog
  line returns its units to remaining.
- `receive_backlog(p_item)` (`create_sheet` or `resolve_issue`) flips
  `awaiting_desk` → `held` with receiver and time, writes a `backlog_in`
  movement (qty = item qty, before 0, after qty, `rack_id` null, `rack_code`
  `DESK`, source sheet/line, note `<number> · line <n> · to desk`), logs
  `backlog_received` on the source sheet, and notifies the source sheet
  creator unless they received it.
- `add_backlog_line(p_sheet, p_item, p_rack, p_qty_units)` (`create_sheet`)
  cuts a line from a `held` item onto a draft/open IN sheet the caller may
  edit. The rack passes the §20 linked-or-override test (`RACK_NOT_LINKED`).
  The line is `pending` with `backlog_item_id` set, `pack_mode` false and the
  SKU's pack qty; lines never merge. Qty beyond remaining raises
  `BACKLOG_QTY` with detail `{remaining}`. Event `line_from_backlog`.
- Confirming (or accept-counting) a backlog line writes the rack movement
  plus a second `backlog_out` movement (qty = line/accepted qty, before and
  after = desk remaining, `DESK`). When remaining reaches 0 the item →
  `reissued`; the receiver is notified `backlog_reissued`
  (`{item, qty, rack, number}`) pointing at the reissued sheet.
- `write_off_backlog(p_item, p_qty, p_reason)` (`undo_any`) writes a
  `backlog_out` movement noted `Write-off: <reason>`; the reason needs 3+
  chars. The item → `written_off` when remaining hits 0. Backlog rows are
  never deleted.
- Desk moves never touch `rack_stock` and never reserve: a backlog move has
  `rack_id` null and `rack_code` `DESK`, enforced by CHECK.
