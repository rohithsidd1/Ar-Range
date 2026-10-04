# Scripts

## `render-frames.mjs` — design frame renderer

Screenshots every `div.v2-screen` frame in a Round 5 bundler export
(`design/pages/<page>.html`) at 2× into `design/renders/<step>/`. Frames
named by `design/renders/<step>/_meta.json` (`{page, board, title, lang?}`
must match exactly); everything also lands in `raw/` and `index-<page>.json`.

```bash
npm i -D playwright                  # once
npx playwright install chromium      # once (see main README)
npm run render -- 03-picker step5    # render + name the 33 picker frames
npm run render -- 08-responsive step5
npm run render -- 09-checklist step12   # a board may have no frames
npm run compare -- step5              # stitch design | app screenshots
```

A board with no phone frames is legal — `02-system` is four specification
boards and `09-checklist` opens with a text checklist — so the renderer waits
for every board's iframe to be attached and for *one* of them to have frames,
not for one frame per board.

## `compare.mjs` — design-vs-app stitcher

Stitches design PNG | app PNG into one image per frame (see `compare/`
under each `design/renders/<step>/`). Created in Step 5, reused every step:

```bash
npm run compare -- step5
```

The app side is a real device or simulator screenshot, dropped in as
`design/renders/<step>/compare/app-<frame>.png`. Step 12 deleted the Maestro
driver (`scripts/shots.mjs`, `scripts/flows/`) that used to capture them: it
needed a booted simulator, an installed app and a local Supabase, so it only
ever ran on one machine. `docs/TEST-PLAN.md` is now the manual session that
produces those screenshots.

## `race-test.mjs` — concurrent reservation race test

Two Floor Managers sign in and race `add_sheet_line` against the same
rack/SKU for 10 rounds, proving the RPC never double-reserves.

```bash
npm run race
```

Env (see `.env.example` at the repo root or export directly):

| Var | Meaning |
|---|---|
| `SUPABASE_URL` | project URL |
| `SUPABASE_ANON_KEY` | anon key |
| `FM1_EMAIL` / `FM1_PASSWORD` | floor manager 1 |
| `FM2_EMAIL` / `FM2_PASSWORD` | floor manager 2 |
| `RACK_CODE` | rack to fight over, e.g. `B-12` |
| `BARCODE` | SKU barcode, e.g. `8901030012341` |

Each round both FMs create an OUT sheet and fire `add_sheet_line`
simultaneously for `ceil(available × 0.6)` units. The script asserts per
round: the expected number of winners (one, or two when both fit),
`qty_reserved ≤ qty_on_hand`, and `sum of successful reservations ==
qty_reserved`. Sheets are cancelled between rounds and at the end.

Needs at least 1 available unit on the rack — run
`supabase/verify/seed_demo.sql` first on a fresh project.

## `generate-brand-icons.py`

Regenerates the app icon set from the brand source. Not part of the build.
