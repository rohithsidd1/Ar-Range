# I18N inventory status

The itemized staff inventory is [`I18N-STAFF-INVENTORY.md`](I18N-STAFF-INVENTORY.md). It covers changed Home, More, rack-list, Settings, Notifications, stock, sheet and inbox surfaces. **Full literal-by-literal coverage of all non-test `src/screens`, `src/ui` and `src/theme` files is outstanding.** Picker and dev files, shared UI primitives, and other area dictionaries require a systematic pass before calling this migration complete.

| File · symbol | Original literal | New key | Status |
| --- | --- | --- | --- |
| `src/screens/picker/PickerSettingsScreen.tsx` · language sheet | English / తెలుగు / हिन्दी | `LANGS` native labels | MOVED (existing labels; now three selectable chips) |
| `src/screens/picker/PickerSettingsScreen.tsx` · camera and sound | Camera / ON / OFF / Sound | cameraTitle / on / off / soundWord | MOVED (pre-existing) |
| `src/ui/T.tsx` · weightToFamily | Onest / Noto Sans Telugu / Noto Sans Devanagari | language-dependent font family, not copy | reviewed |
| `src/ui/useLang.ts` · FONT_BY_LANG | Onest / NotoSansTelugu / NotoSansDevanagari | language-dependent font family, not copy | reviewed |

Remaining rows are **not inventoried**, rather than silently considered translated. Root `src/i18n/strings.ts` remains client-owned; its eventual deletion must follow caller migration. Existing stale-copy tests refer to removed `src/screens/home/strings.ts`, `src/screens/stock/strings.ts`, `src/screens/inventory/strings.ts` and `greetingFor`; test updates are outside this task's permitted edits.
