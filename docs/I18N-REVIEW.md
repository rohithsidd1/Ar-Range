# I18N review (in progress)

This is a partial review; no claim of complete coverage of picker, dev, UI, error or notification dictionaries. Root `src/i18n/strings.ts` is client-owned and remains in place; the client should only delete it after checking its imports and migrating callers to `dict.ts` / `langStore.ts`.

| Area | en | te | hi | Review result |
| --- | --- | --- | --- | --- |
| Home (`src/i18n/strings/home.ts`) | 39 keys | 39 keys | 39 keys | Added translated open, direction and sheet-status words, plus singular/plural lines. Dynamic name, counts and clock are interpolated. |
| Sheets (`src/i18n/strings/sheets.ts`) | 39 keys | 39 keys | 39 keys | Board and cards now use current-language text, including statuses and relative-age captions; source map removed. Counts are based on the visible dictionary entries, not a runtime parity check. |
| Settings (`src/i18n/strings/settings.ts`) | 16 keys | 16 keys | 16 keys | Added More, Design gallery and Notifications. Staff and picker settings expose three language chips. |
| Racks (`src/i18n/strings/racks.ts`) | 84 keys | 84 keys | 84 keys | Rack list, detail, create/edit, QR, labels and rack components use the registry. Corrected printed-size copy and page order; see `docs/I18N-RACK-AREA.md` for the source inventory and test-only map callers. |
| Stock (`src/i18n/strings/stock.ts`) | 95 keys | 95 keys | 95 keys | Migrated stock-in/out screens, line editors, rack tiles and stock shell. Added localized direction tags, paused text and singular line summary. |
| Sheet (`src/i18n/strings/sheet.ts`) | 68 keys | 68 keys | 68 keys | Migrated detail panels and timeline sentences; dynamic names, quantities and rack codes remain values. |
| Inbox (`src/i18n/strings/inbox.ts`) | 79 keys | 79 keys | 79 keys | Migrated tabs, review and resolution panels, receipts and kind/resolution labels; added localized “of” word. |
| Inventory (`src/i18n/strings/inventory.ts`) | 76 keys | 76 keys | 76 keys | Catalog/detail/find/history root screens were already on registry; migrated inventory cards and photo block. |
| Other areas, errors and notifications | not fully audited | not fully audited | not fully audited | Review pending. |

`T` already selects Noto Sans Telugu and Noto Sans Devanagari using `useLang()`. Search of `src/screens/**/*.tsx` found no `fontFamily`; `src/ui/T.tsx` is the only UI code assigning it (theme input styles also assign it). The print-label and system clock formatting remain to review. No checks were executed under the file-tools-only constraint.
