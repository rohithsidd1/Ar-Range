# AR Range — MVP Product Specification

> Superseded by SPEC.md v2 (sheets) on 30 Sep 2026; §7 data model and §10 history remain binding.

**Product:** Godown inventory control for owners, supervisors, and floor managers  
**Platform:** Native iOS + Android (React Native)  
**Auth & cloud:** Supabase  
**Scanner:** One only — VisionCamera v4 `useCodeScanner`  
**Status:** Specification for build. The current app is a local scan prototype, not this product.

---

## 1. What this product is

A floor person should be able to run a godown with a phone.

The unit of work is not “scan a barcode and see Google.”  
The unit of work is:

1. A **rack** exists in a **godown**.
2. Stock **enters** that rack (truck / inward).
3. Stock **leaves** that rack (delivery / outward).
4. Every movement is a **permanent log** tied to a **user**, a **rack**, a **barcode**, and a **quantity**.

If the app cannot answer these questions, it is not ready:

- What is on Rack B-12 right now?
- **Where is this barcode / SKU right now — which rack, how many?**
- When did this box enter or leave (by date), who did it, and which rack?
- When this barcode is scanned for stock-out, which rack loses quantity?
- Who did the last inward / outward, and can we prove it?
- What is this user allowed to do, and can admin change that without a new app build?

---

## 2. Who uses it

One organisation. One godown in MVP. Same app. Rights are **not locked to three job titles**.

**Admin** (the owner account) can create any user, then **give or take any permission**. Roles are only shortcuts — a starting set of ticks. Admin can change a person after that: “this floor guy may stock in, may search stock, may not stock out, may not create racks.”

| Role template | Who they usually are | Default ticks (admin can change) |
|---|---|---|
| **Admin** | Business owner | Everything. Cannot remove their own `manage_users`. Last admin cannot be disabled. |
| **Supervisor** | Shift / floor lead | Racks, catalog, stock in/out, find stock, full history. No team admin unless given. |
| **Floor** | Person receiving or dispatching | Stock in, stock out, find stock, view history. No user admin, no archive rack. |
| **Custom** | Anyone admin creates | Whatever admin ticks. Zero defaults until admin saves. |

Credentials: Admin creates the user (name, email, temp password, permissions). Login is email + password via Supabase Auth. No guest mode. No “scan without an account.”

If two people scan at the same time, both writes go to the same cloud stock. Last write does not silently overwrite — every change is a movement row, and rack quantity is updated in the same transaction.

### 2.1 Permission list (MVP)

Every screen and write checks these flags. Admin can grant or revoke each one, per user, at any time. Changes apply on next action (no app update).

| Permission | What it unlocks |
|---|---|
| `stock_in` | Open Stock In, scan onto a rack |
| `stock_out` | Open Stock Out, deduct from a rack |
| `find_stock` | Search where stock is (barcode, name, date, rack, user) |
| `view_history` | Open History and movement detail |
| `create_sku` | Create item on unknown inward scan, or from Catalog |
| `edit_sku` | Change name / pack qty / photo |
| `create_rack` | Add racks |
| `edit_rack` | Rename zone / note |
| `archive_rack` | Archive an empty rack |
| `undo_own` | Undo the last movement **this user** wrote |
| `undo_any` | Undo another user’s last movement (dangerous; off by default except Admin) |
| `manage_users` | Create users, reset password, disable user |
| `manage_permissions` | Give and take permission ticks |

Rules:

- Admin always has every permission. Those ticks are display-only for Admin.
- A user with `manage_users` but not `manage_permissions` can create a person and apply a **template**, not custom ticks.
- Only `manage_permissions` can flip individual ticks.
- Taking `stock_in` away hides the button and blocks the API. Same for every flag.
- Disabled user cannot log in. History they already wrote stays.
- Permission changes themselves are logged (`permission_audit`: who changed whom, which flag, old → new, when).

---

## 3. The real-world loop (this is the product)

### 3.1 One-time setup (before any truck)

Admin logs in → creates the godown → creates racks that match the physical floor.

Example:

- Zone A: `A-01`, `A-02`, `A-03`
- Zone B: `B-12` (fast movers)
- Zone C: `C-04` (overflow)

Racks are created **before** operations. Empty racks are valid. The floor must exist in the app the same way it exists in the building.

Catalog (SKU master) can be:

- Pre-created by owner/supervisor (name, barcode, pack qty), or
- Created on the floor the first time an unknown barcode is scanned during stock-in.

MVP does **not** require a complete catalog before the first truck. It does require racks.

### 3.2 Stock in — truck arrives

This is inward. Always into a rack. Never into “the warehouse in general.”

1. User taps **Stock In**.
2. User **must select a rack** first. No camera until a rack is chosen.
3. Screen title becomes: `IN · Rack B-12`.
4. Camera stays open. User scans boxes / pieces continuously.
5. Each accepted scan:
   - Beeps
   - Adds quantity of that barcode **onto that rack**
   - Writes a ledger row
   - Does **not** leave the camera
6. Unknown barcode → sheet: **Create item** or **Ignore**. Web name lookup is optional and never sets quantity.
7. User can switch rack mid-session (rare, but allowed) — next scans go to the new rack.
8. **Done** shows a session summary: rack, lines, total units, user, time. That session is already saved (each scan was live). Done is confirmation, not a delayed commit.

**Box vs unit**

- **Unit:** one scan = +1 of that SKU on that rack.
- **Box:** one scan = +`pack_qty` of that SKU on that rack.

The user chooses Unit/Box on the scan screen. The manager decides how they work. The system does not guess.

Same barcode scanned 20 times into B-12 = 20 units (or 20 × pack_qty). That is correct for retail EAN/UPC.

### 3.3 Stock out — delivery leaves

This is outward. Quantity is removed from a **specific rack**, not from a global pile.

User can start stock-out in three ways. Same engine underneath.

**Path A — from a rack**  
Open Rack B-12 → see what it holds → tap **Stock Out** → camera opens locked to B-12 → scan barcodes → only deduct if that barcode exists on B-12.

**Path B — from a product / SKU**  
Open the SKU → see which racks hold it (`B-12: 40`, `A-03: 8`) → pick a rack → stock out from that rack (scan to confirm, or confirm quantity).

**Path C — scan first**  
Tap **Stock Out** → camera opens → scan barcode → app looks up which racks hold that barcode:

- One rack → deduct from that rack.
- Several racks → user must pick the rack, then deduct.
- Zero racks → error. Do not create negative stock. Do not silently pick another rack.

If the scanned barcode is known as a SKU but that SKU is not on the selected rack, refuse. Tell the user: “This code is not on Rack B-12. It is on A-03 (8).”

### 3.4 What “a box” means in MVP

MVP stock is **SKU + rack + quantity**.

We do **not** track unique carton serials (one row per physical box) in MVP. A “barcode box” means: this barcode, this many units, sitting on this rack.

Phase 2 (not MVP): unique carton / SSCC / lot / expiry as first-class rows.

### 3.5 Find stock — “where is it?”

This is a first-class job, not a filter buried in History. Anyone with `find_stock` can answer “where is this, and when did it move?” without doing an in or out.

**How they start**

- Type a barcode, SKU code, or name.
- Or tap the camera on the search field and scan the barcode (same VisionCamera, one shot, then results — not a stock-in session).
- Or pick a date / date range.
- Or pick a rack, or a user.

**What they get**

Two layers. Both required.

1. **Where it is now**  
   For a barcode / SKU: every rack that holds it, with live qty.  
   Example: `890123…  ·  B-12: 40  ·  A-03: 8  ·  Total 48`  
   Tap a rack row → rack detail. Tap **Stock Out from here** only if they have `stock_out`.

2. **When it moved**  
   Movements that match the query: in/out, rack, qty, before → after, who, date/time.  
   Date search with no barcode: “everything that moved on 15 Aug” — still grouped so a floor person can see the day.  
   Date + barcode: “this code on that day” — inward into B-12 at 11:04, outward from B-12 at 16:22.

Empty results must be honest: “Not in any rack” vs “Never seen this barcode” vs “No movements on that date.”

Search is read-only. It does not change stock.

---

## 4. What is in MVP vs what is not

### In MVP (must ship)

- Supabase email/password login
- Organisation + one godown
- Admin creates users; role templates plus per-user permission ticks (give and take)
- Permission audit log
- Create / edit / list racks (code, zone, note)
- **Find stock:** search by barcode (type or scan), name, SKU, rack, user, date / date range — live location + matching movements
- Rack detail: every SKU and qty on that rack
- SKU master: barcode, name, SKU code, pack qty, optional photo
- Unknown barcode → create or ignore (stock-in only)
- Optional web lookup to fill name/photo only
- Stock in: select rack → continuous scan → live write
- Stock out: rack / SKU / scan-first → deduct from the correct rack
- Unit / Box toggle
- Insufficient stock blocked
- Immutable movement history (never delete, never edit qty after write)
- History filters: date, type (in/out), rack, user, barcode
- Home: godown pulse (racks, total units, today’s in/out)
- One scanner: VisionCamera v4

### Not in MVP (do not build yet)

- Multiple godowns / branches
- Purchase orders, invoices, GST, billing
- Customers, transporters, vehicle numbers as required fields (optional note on a session is enough)
- Unique box serial / SSCC identity
- Batch / expiry / FIFO enforcement
- Stocktake / cycle count (needed soon; not the first ship)
- Transfers between racks (move A-01 → B-12). Workaround: out from A-01, in to B-12. Dedicated transfer is Phase 2.
- Offline-first sync queue
- Hardware Bluetooth scanners
- Scandit / second camera SDK
- AR overlays
- Analytics dashboards, charts, forecasts
- Barcode printing
- Multi-language
- Owner self-serve billing

### Honest cut

The current phone app (local AsyncStorage, no login, no racks, stock against a flat item list) is a **scanner rehearsal**. It is not the MVP. Keep the camera. Replace the product around it.

---

## 5. Information architecture (screens)

```
Login
  └── Home (godown pulse)
        ├── Stock In          → Pick rack → Continuous scan session
        ├── Stock Out         → Pick start (rack / SKU / scan) → Session
        ├── Racks             → Rack list → Rack detail → Stock In/Out on this rack
        ├── Find Stock        → Type / scan / date / rack / user → location + movements
        ├── Catalog           → SKU list → SKU detail (which racks hold it)
        ├── History           → Filters → Movement detail
        └── Settings          → Profile, godown, Users & permissions (admin), sign out
```

No “Scan Anything / QR / ISBN / Google result” home. That is dead for this product.

---

## 6. Screen-by-screen UX

### 6.1 Login

- Email, password, Sign in.
- Error states: wrong password, no network, disabled user.
- After login, land on Home. Remember session.
- No sign-up on the floor phone. Admin is provisioned. Admin creates every other user from Settings → Users.

### 6.2 Home

Top: godown name, signed-in user, role.

Three numbers: **Racks** · **Units on hand** · **Today’s movements**.

Two primary actions, equal weight, impossible to miss:

- **Stock In** (receive truck)
- **Stock Out** (dispatch)

Secondary: **Find Stock** · Racks · Catalog · History.

Buttons the user does not have permission for are hidden, not disabled-and-teasing.

Empty state if zero racks: “Create racks before you can receive a truck.” Users with `create_rack` get a button. Others see “Ask admin to create racks.”

### 6.3 Racks

List of racks: code, zone, how many SKUs, how many units.

Create rack: code (required, unique in godown), zone (optional), note (optional).

Rack detail:

- Header: `B-12` · zone · unit total
- Contents table: SKU name, barcode, qty
- Actions: **Stock In here** · **Stock Out from here**
- Recent movements for this rack only

Tapping a content row opens that SKU.

### 6.4 Catalog (SKU)

Search by name / barcode / SKU.

SKU detail:

- Identity: name, barcode, SKU, pack qty, photo
- **Where it lives:** rack + qty (this is the important view)
- Recent movements for this SKU
- **Stock Out this SKU** (then pick rack if more than one)

Edit name / pack qty / photo: requires `edit_sku`. Barcode is immutable after first movement.

### 6.5 Stock In session (the money screen)

**Step 1 — Pick rack**  
Searchable rack list. Last-used rack pinned. No skip.

**Step 2 — Camera stays open**  
Top: `IN · B-12` · Close.  
Center: viewfinder.  
Bottom sheet (always visible):

- Last scan: name, +qty, new qty on this rack
- Session line count
- Toggle: Unit | Box
- Torch · Undo last scan · Done

Rules:

- Camera does not navigate away after a scan.
- Duplicate-frame debounce ~800ms so one box is not counted twice by the camera.
- Scanning the same barcode again after debounce **is** a second unit. That is intentional.
- Undo writes a reversing movement (`adjust` / reverse in). It does not delete the original row.
- Unknown code pauses the camera, shows create/ignore, then resumes on the same rack.

**Step 3 — Done**  
Summary: rack, user, duration, lines, total units. Button: Back to Home.

### 6.6 Stock Out session

Same camera chrome. Title: `OUT · B-12` or `OUT · pick rack`.

If started from scan-first and multiple racks hold the SKU, insert a **rack picker** before deducting. Then lock the camera to that rack.

Refuse when:

- SKU unknown
- SKU known but qty on the chosen rack is 0
- Box mode would remove more than the rack holds

Message must name the rack and the available qty.

### 6.7 Find Stock

Home secondary action. Also reachable from a scan icon on the search field.

**Search bar**

- Text: barcode, SKU code, or name (live results after 2 characters or on submit).
- Scan icon: open camera, read one code, close camera, run the same search. This is not Stock In.
- Filters (chips or sheet): date (today / yesterday / custom range), rack, user, movement type (in / out / any).

**Results — location (if the query is a known SKU / barcode)**

Table: Rack · Zone · Qty on hand. Total row at the bottom.  
If qty is 0 everywhere: “This item exists in the catalog but is not on any rack.”  
If barcode unknown: “Never received. Not in catalog.”

**Results — movements (always, when filters match)**

Same row design as History, scoped to the query. Date-only search is valid: “show me 15 Aug.”

No write buttons on this screen except optional deep links: **Stock Out from B-12** / **Stock In to B-12**, shown only if the user has that permission.

### 6.8 History

Default: newest first, today + last 7 days.

Each row: IN or OUT, SKU name, barcode, rack, qty, before → after **on that rack**, user, time.

Tap row: full movement (immutable). No edit. No delete.

Filters: type, rack, user, barcode/SKU, date range.

Requires `view_history`. Same godown, all users’ rows (hiding history creates floor fights). Admin can later add a `view_own_history_only` flag — not in the first ship.

Find Stock and History share the same movement query. Find Stock leads with **where it is now**. History leads with **what happened**.

### 6.9 Settings

- Name, role template, sign out
- Godown name (admin)
- **Users & permissions** (requires `manage_users`)
- Device: camera permission reminder

### 6.10 Users & permissions (admin)

This is how the godown is staffed. Not a developer console.

**User list:** name, email, template, active, last login.

**Create user**

1. Name, email, temp password (or send email).
2. Pick a template: Admin / Supervisor / Floor / Custom.
3. Template fills the ticks. Admin can then switch any tick on or off.
4. Save. Person can log in immediately.

**Edit user**

- Disable / enable.
- Reset password.
- Change template (asks: replace all ticks, or keep custom ticks).
- Toggle any permission. Each toggle is instant and written to `permission_audit`.
- Cannot disable the last Admin. Cannot remove `manage_users` from yourself.

Floor phones never show this screen.

---

## 7. Data model (Supabase)

One organisation owns one godown in MVP. All operational tables hang off `godown_id`.

### 7.1 Tables

**`organisations`**  
`id`, `name`, `created_at`

**`godowns`**  
`id`, `org_id`, `name`, `address`, `created_at`

**`profiles`**  
`id` (auth.users), `org_id`, `godown_id`, `full_name`, `role_template` (`admin` | `supervisor` | `floor` | `custom`), `active`, `created_at`

**`user_permissions`**  
`user_id`, `permission` (text, see §2.1), `granted` (boolean), `updated_at`, `updated_by`  
Primary key `(user_id, permission)`. Missing row = not granted.

**`permission_audit`**  
`id`, `godown_id`, `actor_id`, `target_user_id`, `permission`, `old_value`, `new_value`, `created_at`  
Append-only. Admin gave or took a right.

**`racks`**  
`id`, `godown_id`, `code` (unique per godown), `zone`, `note`, `created_by`, `created_at`, `archived_at` (nullable)

Do not hard-delete a rack that has movements. Archive it. Stock must be zero before archive.

**`skus`**  
`id`, `godown_id`, `barcode` (unique per godown), `sku_code`, `name`, `pack_qty` (default 1), `image_url`, `created_by`, `created_at`, `updated_at`

**`rack_stock`**  
`id`, `godown_id`, `rack_id`, `sku_id`, `qty_on_hand`  
Unique `(rack_id, sku_id)`  
This is the live quantity on a rack. Source of truth for “what is on B-12.”

**`movements`**  
`id`, `godown_id`, `rack_id`, `sku_id`, `barcode`, `type` (`in` | `out` | `adjust`), `qty`, `qty_before`, `qty_after`, `pack_mode` (boolean), `actor_id`, `session_id`, `note`, `created_at`

This table is **append-only**. RLS: insert + select. No update. No delete.

**`scan_sessions`**  
`id`, `godown_id`, `rack_id` (nullable until chosen), `type` (`in` | `out`), `actor_id`, `started_at`, `ended_at`, `line_count`, `unit_count`

A session is the truck-unload or dispatch sitting. Individual scans still write `movements` live.

### 7.2 Quantity rules

- `rack_stock.qty_on_hand` is updated in the **same transaction** as the movement insert.
- `qty_after` on the movement must equal the new `rack_stock.qty_on_hand`.
- Outward: `qty_on_hand >= qty` or the transaction fails.
- Never store stock only on the SKU. SKU has no `qty_on_hand`. Stock lives on the rack.

Global “how many of this SKU exist?” = `sum(rack_stock.qty_on_hand) where sku_id = X`.

### 7.3 Security (RLS)

- User can only see rows for their `godown_id`.
- Every write checks `user_permissions` for that action (`stock_in`, `stock_out`, `create_rack`, …). Role template is not enough.
- `manage_users` / `manage_permissions` required to insert profiles or change ticks.
- `find_stock` and `view_history` are read paths. No stock mutation.
- Service role is never in the app.

---

## 8. Scanner rules (do not reopen this debate)

- One library: `react-native-vision-camera` v4 `useCodeScanner`.
- Always-on types for inventory: EAN-13, EAN-8, UPC-A, UPC-E, Code-128, Code-39, ITF, QR, Data Matrix.
- On-device decode. Offline decode is fine. **Writes require network** in MVP (Supabase).
- If the network fails mid-session: show the failed scan, keep camera open, retry that write. Do not pretend stock changed.
- Do not add Scandit, Dynamsoft, ZXing, or a second camera plugin.

---

## 9. Edge cases the MVP must handle

| Situation | Required behaviour |
|---|---|
| Truck arrives, zero racks | Block stock-in. Tell them to create racks. |
| Unknown barcode on stock-in | Create or ignore. After create, apply this scan to the current rack. |
| Unknown barcode on stock-out | Refuse. Do not create an item on the way out. |
| Same barcode, two racks | Stock-in goes to the selected rack. Stock-out asks which rack if ambiguous. |
| Box mode, pack_qty = 12, rack has 5 | Refuse. “Only 5 on B-12.” |
| Two phones stock-in to B-12 at once | Both succeed if stock allows. Each has its own movement. |
| Undo | Reverse movement. Original row stays. |
| User kills the app mid-scan | Already-written scans stay. Session `ended_at` can be null. Next open is fine. |
| Rack archived with stock | Forbidden. |
| Change pack_qty after stock exists | Allowed. Does not rewrite old movements. Future Box scans use new pack_qty. |
| Change barcode | Forbidden after first movement. |
| User without `manage_users` opens Users | Hidden. API denied. |
| Admin takes `stock_out` from a floor user | Button disappears. Next out scan is rejected. |
| Find stock: barcode never received | “Never seen. Not in catalog.” |
| Find stock: in catalog, qty 0 | “Not on any rack.” Show last outward movement. |
| Find stock: date with no moves | “No movements on that date.” |
| Last admin disabled | Forbidden. |

---

## 10. History — what “everything” means

A movement row is the legal record. It must be able to reconstruct the day:

- **Who:** `actor_id` + name + role at time of write (store name snapshot on the row or join profile)
- **When:** server timestamp
- **What:** in / out / adjust
- **Which code:** barcode + sku name snapshot (names change; history should still read)
- **Which rack:** rack code snapshot
- **How many:** qty, pack_mode
- **Rack qty before and after**

Snapshots (`sku_name`, `rack_code`, `actor_name`) are stored on the movement so history still makes sense if a rack is renamed or a SKU is edited.

---

## 11. What we already have vs what we must replace

| Piece | Today | MVP |
|---|---|---|
| Camera | VisionCamera v4, works on iPhone + Nord CE | Keep |
| Continuous scan | Built (stay on camera, beep, increment) | Keep the interaction, bind it to a rack |
| Local item + qty | AsyncStorage, no rack | Delete as source of truth |
| Ledger | Local movements | Move to Supabase `movements` |
| Login | None | Supabase Auth |
| Users / permissions | None | Admin creates users; per-user ticks |
| Find stock | None | Search by barcode, date, rack, user |
| Racks | None | First-class, mandatory for in/out |
| Stock location | Flat qty on item | `rack_stock` |
| Google / Open Facts | Result screen / create-item helper | Helper only on create SKU |
| Home | Demo scan cards | Godown pulse + In / Out |

---

## 12. Build sequence (implementation order)

Do not start with more camera work. Do not start with analytics.

1. **Supabase project** — tables, RLS, seed one org, one godown, one admin.
2. **Auth + permissions** — login, session, `user_permissions`, Admin seed.
3. **Racks** — create, list, detail (empty contents).
4. **SKU + rack_stock + movements** — API layer in the app.
5. **Stock In** — pick rack, continuous scan, create-on-unknown, live write.
6. **Stock Out** — three entry points, rack-safe deduct.
7. **Find Stock + History** — location search (barcode / date / rack / user) and ledger.
8. **Users & permissions UI** — Admin creates users, gives and takes ticks.
9. **Kill the old local demo home** so nobody can use the prototype path in production.

Ship after step 7. Step 8 ships in the same release if Admin cannot otherwise staff the floor. Step 9 must happen before any real godown uses the build.

---

## 13. Acceptance tests (MVP is done only if these pass)

1. Admin logs in, creates racks `A-01` and `B-12`.
2. Admin creates a floor user with `stock_in` + `find_stock`, without `stock_out` or `manage_users`. That user cannot create users and cannot open Stock Out.
3. Admin later ticks `stock_out` on that user. Stock Out appears. Admin can take it away again.
4. Truck: Stock In → `B-12` → scan SKU X three times (unit) → `B-12` shows X = 3. History has 3 IN rows.
5. Same SKU scanned into `A-01` twice → X is 3 on B-12 and 2 on A-01. Catalog shows total 5.
6. Stock Out scan-first of X → app asks B-12 or A-01 → pick B-12 → scan once → B-12 has 2. A-01 still 2.
7. Stock Out from B-12 of a barcode that only lives on A-01 → refused, with a message naming A-01.
8. Unknown code on stock-out → refused.
9. Unknown code on stock-in → create name → that scan lands on the selected rack.
10. Box mode, pack_qty 10, one scan IN to A-01 → A-01 +10.
11. Out 10 when A-01 has 4 → refused.
12. Undo last IN → adjusting movement written; rack qty back; original IN still in history.
13. Kill app after two scans, reopen → those two units are still on the rack.
14. History filter by rack B-12 shows only B-12 rows, with user name and before/after.
15. Two devices stock-in to B-12 at once → both quantities appear, no lost write.
16. Find Stock: scan / type barcode X → shows B-12: 2 and A-01: 2, total 4.
17. Find Stock: date = today → lists today’s in/out for that godown.
18. Find Stock: unknown barcode → “Never seen. Not in catalog.”
19. Admin removes `find_stock` from a user → Find Stock hidden; API denied.

---

## 14. Success for this MVP

A permitted user can receive a truck into a named rack, dispatch from a named rack, search where any barcode is (and when it moved), and Admin can create people and give or take any permission without a new build.

If they still need a paper register beside the phone, the MVP failed.

---

## 15. Open decisions (do not block build)

These can be decided during implementation with a default:

| Topic | Default for MVP |
|---|---|
| Invite method | Admin enters email + temp password; optional email send |
| Session note (vehicle / invoice no.) | Optional free-text on Done |
| History visibility | Anyone with `view_history` sees the whole godown |
| SKU photo | Optional, from web lookup or skip |
| Rack capacity | Not enforced |
| Stocktake | Next release after first live week |

---

## 16. One-sentence contract

**Select a rack. Scan. The barcode’s quantity moves onto or off that rack. Anyone with permission can search where that stock is (code, date, rack, user). Admin creates users and can give or take every permission.**
