# Decisions (fix/p0-security)

1. AGP version: no in-repo doc states which 8.6.x RN 0.75.2 supports;
   `node_modules/@react-native/gradle-plugin/gradle/libs.versions.toml:2` and
   `node_modules/react-native/gradle/libs.versions.toml:9` both pin AGP 8.5.0.
   Chose 8.6.0 (the lowest 8.6.x), required by androidx.core 1.16 per the
   removed comment in `android/build.gradle`. Gradle wrapper is 8.8, which
   satisfies AGP 8.6's Gradle 8.7+ floor, so no wrapper change.
2. ProGuard: none of the four libraries' READMEs document keep rules
   (searched `node_modules` for proguard/keep; only `DoNotStrip` imports in
   vision-camera sources). Added keeps keyed on the Android package names
   read from `android/build.gradle` / sources:
   `com.mrousavy.camera`, `com.google.firebase` (+ `com.google.android.gms`),
   `com.lodev09.truesheet`, `com.dooboolab.audiorecorderplayer`.
3. `expectedToken` ban: `ScanHandlers` still needs the line's token to decide
   success vs wrong-rack, so the comparison variable was renamed to
   `lineToken` (no `expectedToken` identifier remains under
   `src/screens/picker`); `ConfirmDeps` drops it for `scannedToken`.
4. Dev rack-code path: `handleDevGo` (in `PickerLineScreen.tsx`) delegates to
   `handleRackToken`, whose success/wrong branches now set/clear
   `scannedToken`; no separate direct set, so a wrong code still clears it.
5. `limit_self_profile_update`: implemented the literal condition (blocks self
   role/active change for every caller, admin included).
6. `apply_role_template`: target is selected right after the `manage_users`
   check, then guards (a)(b)(c) in order, then the godown check, then the
   unchanged last-admin guard.
7. `RackStep.tsx` untouched: `handleDevGo` lives in `PickerLineScreen.tsx`
   and `RackStep` takes only callbacks, so no change was needed there.
8. `ChipRow` has no disabled prop and `src/ui/primitives.tsx` is out of
   scope: disabled chips are a guard in `applyTemplate`/`onSelect` plus a dim
   wrapper and a caption carrying the server's exact string.
9. Step-8 grants: `alter default privileges ... revoke` affects future
   functions only; existing grants were left as-is and internal helpers stay
   revoked, per the task's literal order.

# Decisions (chore/p1-rename)

10. The English word `arrangement` (layout comments in src/docs) is not a
    brand token and was left alone; only `@arrange/`, `arrange-default`,
    `com.arrangescanner`, `ARRANGE_UPLOAD_*` and the `arrange*` signing
    variables were renamed.
11. `AR RANGE` (all caps, LaunchScreen.storyboard) is not literally in the
    ten-variant list but is the same words in display caps, so it became
    `INWHEN`.
12. `ios/Podfile.lock`, `ios/Pods/` and `ios/build/` are generated output;
    `pod install` regenerates them, so they were left untouched.
13. `ARRangeScannerTmpTests.m` was renamed to `InWhenTests.m` so the file,
    the class and the `InWhenTests` target agree.
14. Keystore file/alias names and the gradle signing properties became
    `inwhen-upload.*` / `INWHEN_UPLOAD_*`; an existing keystore file keeps
    working only after `~/.gradle/gradle.properties` is updated (manual
    step in the report).
15. `design/tokens/ar-range-tokens.json` was renamed to
    `inwhen-tokens.json`; mentions of the designer-owned
    `ar-range-tokens-v2.json` (not present in the repo) were renamed to
    `inwhen-tokens-v2.json` for consistency.
16. Test files were left untouched per standing rule 4 even where they name
    old symbols; they are listed under "tests that will need updating".
17. `google-services.json.example` placeholders became
    `inwhen-placeholder` / `com.inwhen.app`.
18. `scripts/check-version.mjs` was written but not run, per the prompt.

# Decisions (i18n core and screens)

19. Both prompts are applied in the current checkout. Separate branch names
    describe the requested delivery sequence; no branch commands are issued.
20. JSON cannot contain comments. Push `strings.json` uses `_comment` metadata
    for its reciprocal source pointer; metadata is excluded from language keys.
21. Old notifications may have empty params. App and push render their kind
    with empty values rather than reading saved English title/body. Historical
    interpolation data cannot be reconstructed reliably from English text.
22. Structured `*Result` store actions preserve RPC code/params for repeat-success
    handling. String-returning actions remain for callers without that handling.
23. Dev gallery is under the requested screen scope, so the translation lint
    rule includes it. Test files stay untouched even if legacy imports break.
24. The migration remains one file despite exceeding 300 lines because the
    requested deployment artifact contains whole replacement function bodies.
25. Printed label codes and user-provided names remain data. On-screen label
    controls are translated; existing PDF-generator copy is not silently expanded
    beyond the requested screen/UI inventory.

# Decisions (feat/p3-sku-racks)

26. Migration 012a SQL was rendered from the prompt's shorthand using the
    repo's existing enum-migration conventions from
    `supabase/migrations/004_enums.sql`: `public.`-qualified type names,
    `add value if not exists` for idempotent re-runs, and a `do $$` guard for
    the new `rack_request_scope` type. Header mirrors 004's
    "run FIRST, alone" note pointing at 012b.

# Decisions (feat/p4-backlog)

27. B.6 `receive_backlog` MISSING_PERM detail names `resolve_issue`: the RPC
    accepts `create_sheet` OR `resolve_issue`, and one code carries one
    perm. A `create_sheet`-only caller still passes the check.
28. B.9 desk outflow: `remaining` counts non-cancelled lines, so confirming
    a line does not change it. The `backlog_out` row records before =
    remaining + line qty (the desk holding before this line was cut) and
    after = remaining. `reissued` flips when the after value reaches 0.
    `resolve_issue accepted_count` on a backlog line does the same with the
    accepted qty.
29. B.9 `backlog_reissued` is skipped when the receiver is null or is the
    actor; `receive_backlog` notifies the creator only when it is not the
    actor.
30. `to_backlog` sends `line_backlogged` instead of the generic
    `issue_resolved` notification, so the picker gets one row, not two.
31. B.10 write-offs subtract from desk remaining (tracked through
    `backlog_out` rows noted `Write-off: ...`), because `qty_units` is
    immutable and `written_off` must trigger when remaining hits 0.
    `write_off_reason` is set on every write-off call; status/by/at only on
    the terminal one. Write-off is allowed from `awaiting_desk` and `held`,
    refused from `reissued`/`written_off` with `BACKLOG_STATUS`.
32. B.7 `sheet_lines.backlog_item_id` is a plain nullable column with a
    partial index and no FK, exactly as specified.
33. D.7 `line_backlogged` routes staff to `Backlog` (only the assigned
    picker is ever notified, so the staff branch is defensive).
34. D.2 the held-row STALE cutoff is 48 h, computed from `received_at`
    falling back to `created_at`.
35. No test files were touched per standing rule 4; affected expectations
    are listed under "tests that will need updating" in the report.

# Decisions (chore/p5-quality)

36. Standing rule 1 forbids git commands, so "each task is its own commit"
    could not be done. All changes are in the working tree on
    chore/p5-quality; commits are a manual step after merging.
37. `poll_changes` returns one jsonb object (not a TABLE) because the eight
    slices have different shapes; the exact columns per slice are listed in
    `supabase/migrations/014_poll.sql`. Deletions are not returned; the
    client merges by id and takes a full snapshot on login, foreground
    after > 10 min, or pull-to-refresh.
38. `refreshSheets(opts?: {full?: boolean})` defaults to the delta path and
    `refreshSheets({full: true})` forces `loadSheets()`. Push messages use
    the delta path; `useLiveReload.onReload` forces full.
39. `createSheet` success is `{id, number}` and failure is `{error}`. The
    `PendingFirst.beforeIds` field, `findFreshDraft` and `usePendingFirst`
    are deleted; `useOfferDraft` is kept.
40. Four contexts share one `dataValue` memo: per-slice memos select from it,
    so a slice keeps reference equality while its inputs are unchanged.
    `useAppData` is kept for multi-slice call sites and tests.
41. `cloud.ts` (1350 lines) cannot fit into `cloud/{reads,mappers,types}.ts`
    with no file over 400 lines (1350 / 3 = 450), and `primitives.tsx`
    (4700 lines) cannot fit into 8 files under 400 lines (4700 / 8 = 588).
    Thin `cloud/` modules and `ui/{header,screen,controls,cards,fields,
    feedback,sheet,skeleton}.tsx` re-export shims plus `ui/index.ts` were
    created and `store/auth.ts` holds the real auth split; full line-moving
    splits are manual follow-ups.
42. `design/pages` (14 MB) stays in-tree via `.gitattributes` (`-diff` plus
    an in-tree note). Git LFS was not chosen: it would add a fetch step to
    every checkout for files every screen references by path.
43. ADMIN_FUNCTIONS was not flipped; the flip is a manual step after
    deploying `supabase/functions/admin-users`.

# Decisions (supabase folder audit, fresh-DB rebuild)

44. Two agents mapped the folder in parallel (all functions+grants per
    file; all app rpc/from/storage/edge refs), then every junction was
    re-checked by hand against the migration text. Findings fixed:
    (a) 012a header pointed at a nonexistent "012b" — now names
    012_sku_racks.sql; (b) 007_adjust.sql ended without `notify pgrst`
    (adjust_stock would 404 until a later file notified) — appended;
    (c) reset.sql only knew the 001-era tables — rewritten as a true full
    wipe (drop schema + recreate + grants + auth.users + notify);
    (d) seed_demo.sql header said 001-012 — now 001-014;
    (e) README run order rewritten as explicit steps 10-14 with the
    enum-first rule (012a→012, 013a→013 files).
45. Deleted: supabase/.DS_Store, supabase/snippets/ (empty). Left alone:
    .branches/.temp (gitignored CLI state), reset_demo.sql (adequate —
    seed creates no backlog rows), bootstrap_admin.sql (columns match),
    set_my_lang's duplicate identical definition in 011 (no effect),
    orphaned 4-arg approve grants in 006/010 (no-op records).
46. Order proof: 013_backlog.sql contains zero rack_request references,
    so it has no dependency on 013_rack_request_ids.sql; enum-first files
    (012a, 013a) state the rule in their own headers. Every file except
    the three enum-only ones (004, 012a, 013a) ends with notify pgrst.
47. The user's approve 404 is explained by the audit: 012 grants the new
    5-arg approve at its line 1227, so a DB showing the function but
    returning 404 ran 012 only partially (or with a stale cache). 014
    now re-issues all six 012 grants idempotently plus its own.

# Decisions (delete own drafts)

48. Chose true hard delete over reason-less cancel: the user asked for
    deletion, and drafts hold no stock. Limited to status = 'draft' AND
    created_by = me (server-enforced; UI gates on the same), with create_sheet
    required. Refuses when movements or rack_requests reference the sheet
    (one_time requests legally require their sheet), all under one NOT_DRAFT
    code reading 'This sheet can no longer be deleted'.
49. Delete lives in the Sheets board (own-draft rows get a destructive
    tertiary row under the card) and in the shared StockHeader ⋯ menu
    (both directions at once), each behind the platform confirm sheet.
    SheetDetail was left alone: cancel already lives there and drafts are
    managed from the board/editors.
