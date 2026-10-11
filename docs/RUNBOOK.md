# InWhen — Runbook

## Onboarding a real godown

1. **Run migrations** `001` → `006` in order (see `README.md`). Verify with
   `supabase/verify/005_verify.sql` and `006_smoke.sql`.
2. **Bootstrap admin** — `001` seeds the first admin from
   `supabase/bootstrap_admin.sql` (or create one via the dashboard). Log in,
   set the godown name (Settings → Godown).
3. **Create a manager** — Settings → Users → CREATE USER → template
   Manager. This is the person who runs the floor app day to day.
4. **Create racks, then items** — Home → RACKS → + CREATE RACK (one rack
   per physical shelf unit, before any truck; zone and note optional).
   Then Home → CATALOG → + NEW ITEM: every item is created **with its
   racks** — pick at least one, because an inward sheet line can only name
   a rack the item is linked to (SPEC §20). Editing the set later is
   Item detail → EDIT RACKS. If a rack is full or missing, the FM asks for
   a link from the Stock In line editor (`Request another rack`) and a
   manager approves it on the Inbox **Racks** tab.
5. **Print labels** — RACKS → PRINT ALL LABELS → share/print the image →
   stick one label per rack. The QR encodes `INW-RACK:<token>`, not the
   rack id. If a label is lost or leaked, Rack Detail → QR LABEL →
   NEW CODE rotates it; old labels die. Old `ARR-RACK:` labels became
   invalid with the InWhen upgrade — reprint all labels after the upgrade.
6. **Create pickers** — Settings → Users → CREATE USER → template Picker.
   Give them the temp password; they sign in and land on My work. A picker
   is assignable only with the explicit `pick_sheet` tick (the Picker
   template has it).
7. **First truck** — FM: Stock In → scan or catalog-tap each box → set
   units or boxes × pack → pick the rack → ADD LINE → DONE. The sheet
   opens; assign it to a free picker from the Sheets board.

## Daily ops — who does what

| Person | Job |
|---|---|
| Floor Manager | Writes IN/OUT sheets, assigns pickers, resolves problems, confirms receipt of trolleys |
| Picker | My work only: scan rack, count, set fill, confirm — or raise a problem |
| Manager | Approves catalog requests, sets SKU photos, can act in the FM's place at any step |
| Admin | Users, permissions, godown name, rack creation |

Rhythm: truck arrives → FM writes IN sheet → assign → picker shelves →
sheet completes → FM is notified. Dispatch: FM writes OUT sheet (stock
reserves on the first line) → assign → picker picks → sheet `picked` →
FM/Manager taps RECEIVED at the desk → completed.

## Recovery

**Picker phone dies mid-sheet.** The sheet stays `assigned`/`in_progress`.
FM opens Sheets → the sheet → REASSIGN to a free picker (done lines stay
done; pending lines move over; both pickers are notified) — or TAKE BACK to
return it to the pool. If the picker is simply gone, cancel is refused once
any line is done; reassign instead.

**Picker raised a problem by mistake.** Manager: INBOX → Problems →
SEND BACK. The line returns to pending and the picker retries.

**Rack full at the rack.** Do not write a correcting sheet — nothing was
shelved, so there is nothing to correct. Manager: INBOX → Problems → TO
BACKLOG. The picker brings the units to the desk (`Bring to desk`), the desk
takes them with RECEIVED on the Backlog screen, and a new inward sheet cuts
lines from the desk. The desk queue shows what is still waiting and what was
written off; every step stays in history as a desk movement.

**Wrong count accepted (stock on rack ≠ sheet qty).** Movements are
append-only — never edit or delete. Write a correcting sheet: an OUT sheet
for the surplus (or an IN sheet for the shortfall) so the rack ends at the
truth. The original movement stays in history.

**Rack label lost/damaged.** Rack Detail → QR LABEL → NEW CODE. Print and
stick the new label; the old token stops working. Reprint all labels after
the InWhen upgrade: labels printed before it encode `ARR-RACK:` and no
longer scan.

**Reservation stuck on a draft.** OUT drafts reserve stock. Close the draft
and choose RELEASE & CANCEL — the reservation returns to available.

**Stale sheets.** A draft, or an open sheet with no picker, older than 4 h is
tagged STALE on the Sheets board and on Sheet Detail, and Home shows
`N stale sheets holding stock`. Nothing is cancelled automatically — humans
decide. If you want a nightly job instead, a small SQL `cron` can list
candidates:

```sql
select number, status, created_at from public.sheets
where (status = 'draft' or (status = 'open' and assigned_to is null))
  and created_at < now() - interval '4 hours';
```

**Two FMs, same stock.** Reservations are atomic per line; the second
`add_sheet_line` beyond available fails with `Only N available on <code>`.
Run `npm run race` to prove it.

## Nightly notification purge

`public.purge_old_notifications()` deletes read notifications older than 90
days and unread older than 180 days, and returns the deleted count. Migration
009 schedules it nightly at 03:00 via `pg_cron` when the extension is
available. If your project has no `pg_cron`, run it yourself nightly:

```sql
select public.purge_old_notifications();
```

## Moving user creation to the Edge Function

`create_staff` / `reset_staff_password` write directly to `auth.users`. The
`supabase/functions/admin-users` Edge Function does the same job through
`auth.admin` with the service role and the same request/response shapes.

1. Deploy: `supabase functions deploy admin-users` (see
   `supabase/functions/admin-users/README.md`).
2. Flip the flag — no code change: set `ADMIN_FUNCTIONS = true` in
   `src/lib/env.ts` (`api.createStaff` / `api.resetStaffPassword` then call
   `supabase.functions.invoke('admin-users')` instead of the RPCs).
3. Roll back any time by setting `ADMIN_FUNCTIONS = false`.
