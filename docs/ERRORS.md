# InWhen — Server error codes

Every `raise` in `supabase/migrations/011_i18n.sql`, `012_sku_racks.sql`
and `013_backlog.sql` carries a stable `UPPER_SNAKE` code in `message` with JSON params in
`detail` (`errcode = 'P0001'`). Clients render their own copy from
`src/i18n/errors.ts` (same codes, same params) and push from
`supabase/functions/push`. English below is the dashboard/reference text.
The migration also codes trigger errors from 001/005; `params` on notification
rows is immutable except for the independent `read_at` update. Previously
stored notifications retain their English `title` and `body` as fallback.

| CODE | params | English text |
|---|---|---|
| NOT_SIGNED_IN | — | Not signed in |
| MISSING_PERM | perm | Missing {perm} |
| UNKNOWN_SHEET | — | Unknown sheet |
| UNKNOWN_LINE | — | Unknown line |
| UNKNOWN_ISSUE | — | Unknown issue |
| UNKNOWN_REQUEST | — | Unknown request |
| UNKNOWN_USER | — | Unknown user |
| UNKNOWN_PICKER | — | Unknown picker |
| UNKNOWN_RACK | — | Unknown rack |
| UNKNOWN_ITEM | — | Unknown item |
| NOT_A_PICKER | name | {name} is not a picker |
| ALREADY_ON | name, number | {name} is already on {number} |
| ONLY_EDIT_OWN_SHEET | name | Only {name} can edit this sheet |
| CANNOT_EDIT_SHEET | status | Cannot change lines: sheet is {status} |
| SHEET_STATUS | status | Sheet is {status} |
| SHEET_ALREADY_TERMINAL | status | Sheet is already {status} |
| NOTHING_TO_RECEIVE | status | Nothing to receive: sheet is {status} |
| LINE_ALREADY_DONE | status | Line already {status} |
| LINE_STATUS | status | Line is {status} |
| ALREADY_ASSIGNED | name | Already assigned to {name} |
| CANNOT_REASSIGN | status | Cannot reassign: sheet is {status} |
| CANNOT_UNASSIGN | status | Cannot unassign: sheet is {status} |
| OPEN_SHEET_FIRST | — | Open the sheet first |
| NEED_LINE | — | Add at least one line |
| REASON_REQUIRED | — | Reason is required |
| CANNOT_CANCEL_DONE | lines | Cannot cancel: {lines} lines already moved stock |
| NOT_YOUR_SHEET | — | This sheet is not yours |
| WRONG_RACK | rack | Wrong rack. Go to {rack} |
| WRONG_ITEM | item | Wrong item. This is not {item} |
| COUNT_MISMATCH | sheet, counted | Count mismatch: sheet says {sheet}, you counted {counted}. Raise a problem instead |
| FILL_REQUIRED | — | Pick a fill level |
| ONLY_AVAILABLE | avail, rack | Only {avail} available on {rack} |
| STOCK_CHANGED | avail, rack | Stock changed under you: only {avail} on {rack} |
| COUNT_NEGATIVE | — | Count cannot be negative |
| QTY_MIN | — | Quantity must be at least 1 |
| PACK_MIN | — | Units per box must be at least 1 |
| BOX_MIN | — | Box count must be at least 1 |
| PACK_MATH | — | Boxes × units per box must equal total units |
| BARCODE_REQUIRED | — | Barcode is required |
| NAME_REQUIRED | — | Name is required |
| EMAIL_REQUIRED | — | Email is required |
| PASSWORD_MIN | — | Password must be at least 6 characters |
| EMAIL_TAKEN | — | That email already exists |
| NO_COUNT | — | No count on this issue |
| TOO_MANY | — | Cannot take more than the sheet asked |
| NEED_RACK | — | Pick a new rack |
| SAME_RACK | — | Pick a different rack |
| UNKNOWN_RESOLUTION | — | Unknown resolution |
| IN_CATALOG | name | Already in catalog as {name} |
| ALREADY_REQUESTED | name | Already requested by {name} |
| SKU_TAKEN | — | That SKU code already exists |
| FILL_RANGE | — | Fill level must be 0 to 4 |
| NOTHING_TO_CHANGE | — | Nothing to change |
| BELOW_RESERVED | reserved, rack | Cannot go below {reserved} reserved units on {rack} |
| CANNOT_DROP_OWN_MANAGE | — | You cannot take manage_users from yourself |
| ADMIN_TICKS | — | Admin ticks are display-only |
| WRONG_GODOWN | — | Wrong godown |
| CANNOT_DEMOTE_LAST_ADMIN | — | Cannot demote the last admin |
| CANNOT_DISABLE_LAST_ADMIN | — | Cannot disable or demote the last admin |
| CANNOT_CHANGE_OWN_ROLE | — | You cannot change your own role |
| MAKE_ADMIN_ONLY | — | Only an admin can make an admin |
| CHANGE_ADMIN_ONLY | — | Only an admin can change an admin |
| CANNOT_EDIT_PROFILE | — | Cannot edit this profile |
| TOKEN_REQUIRED | — | Token is required |
| BAD_PLATFORM | — | Platform must be android or ios |
| TOKEN_OWNED_BY_OTHER | — | Token belongs to another user |
| BAD_LANG | lang | Language must be en, te or hi |
| ALREADY_RAISED | — | Already raised |
| REQUEST_ALREADY_REVIEWED | status | Request already {status} |
| ISSUE_ALREADY | status | Issue already {status} |
| RACK_NOT_EMPTY | units | Empty the rack before archive. {units} units remain |
| BARCODE_LOCKED | — | Barcode cannot change after the first movement |
| MOVEMENTS_APPEND_ONLY | — | Movements are append-only |
| ROWS_NEVER_DELETED | table | {table} rows are never deleted |
| CONFIRMED_LINE_IMMUTABLE | — | Confirmed lines are immutable |
| NOTIFICATION_READ_ONLY | — | Notifications are read-only except read_at |
| RACKS_REQUIRED | — | Pick at least one rack |
| RACK_NOT_LINKED | rack, item | {item} is not linked to {rack} |
| RACK_ALREADY_LINKED | rack, item | {item} is already linked to {rack} |
| NEED_SHEET | — | Pick a sheet for a one-time rack |
| BACKLOG_IN_ONLY | — | Only IN sheets can use the desk backlog |
| BACKLOG_QTY | remaining | Only {remaining} units left at the desk |
| BACKLOG_STATUS | status | Backlog item is already {status} |
| NOT_DRAFT | — | This sheet can no longer be deleted |

Notification helpers accept a final optional `p_params jsonb` argument;
the old overloads are removed and both helpers remain internal (no client
EXECUTE grant). `set_my_lang(p_lang text)` is granted only to authenticated
users, accepts `en`, `te` or `hi`, and updates the caller's own profile.
