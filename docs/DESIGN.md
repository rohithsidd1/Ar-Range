# Design System v3

> **Source of truth: `design/pages/`.**
>
> The nine files in `design/pages/` are the Claude Design **Round 5** exports.
> Every pixel of this app implements those files. This document is *derived*
> from them and must not be hand-tuned — if a value here is wrong, the design
> is wrong, and the fix goes into the export and then gets re-extracted.
>
> The extraction, the measured occurrence counts and the provenance of every
> value are in `design/tokens/ar-range-tokens.json`. The frame-by-frame
> inventory, including which design frame defines each app screen, is in
> `design/INVENTORY.md`; which of those frames the app actually draws, and
> what is still open, is in `docs/PARITY.md`.
>
> The mechanics the design system rests on: the `T` component, the `Icon`
> wrapper, the lint bans on `fontSize:`/`fontFamily:` literals, `useLayout`,
> the Gallery, and `src/platform` as the only place the OS is allowed to
> matter. There are no deprecated primitives left in the system — Step 12
> deleted the nine v2 bridges (`Kicker`, `Hairline`, `Chip`, `SearchBar`,
> `EmptyWarn`, `DashedNote`, `OutlineButton`, `ScanMark`, `rowHit`) and every
> v2-only prop (`PrimaryButton tone/ink/size`, `Field height/aside`,
> `RackPill`, `PrimaryFlags.md`, `legacyText`, `font.extraBold`), so
> `grep -rn "@deprecated" src` is empty by construction.

---

## 1. The one idea

**Monochrome chrome. Colour only ever means something.**

- Cards and the page share the same white surface. Cards are separated by a
  1 px `#E6E6E6` border and a 20 px radius — never by a shadow, never by a
  fill. The bottom sheet is the *only* shadow in the app.
- There is no brand accent. The primary button is a solid ink pill; the
  secondary is a white pill with a hairline ink border.
- Colour appears only as a status tint, and the design's rule is absolute:
  **every coloured element also carries an icon or a word.** A red pill with no
  icon and no label is a bug, because a picker on a godown floor cannot rely on
  hue alone.

## 2. Tokens

All of the below is in `src/theme/tokens.ts`. Screens and primitives consume it
through `<T>` and the primitives — never raw values.

### 2.1 Colour

Monochrome:

| Role | Hex | Used for |
|---|---|---|
| `ink` | `#111111` | primary text, icon strokes, black pill fills, outlined rings |
| `white` | `#FFFFFF` | card + page surface, text on ink |
| `sunken` | `#F5F5F5` | sunken / secondary fill |
| `border` | `#E6E6E6` | 1 px card and divider borders |
| `track` | `#EEEEEE` | progress track, skeletons |
| `textSecondary` | `#4A4A4A` | captions, meta, labels, units, placeholders (8.9:1) |
| `muted` | `#6F6F6F` | disabled text, chevrons, empty-level icons |
| `disabled` | `#BDBDBD` | text on ink, disabled borders |
| `cameraPlate` | `#161616` | camera viewfinder plate |

Status — text on its own tint, always:

| Status | Text | Tint |
|---|---|---|
| red | `#C62828` | `#FDEBEB` |
| green | `#2E7D32` | `#E8F5E9` |
| amber | `#8A5200` (`#B26A00` for icons) | `#FFF4E0` |
| blue | `#1E4FBF` | `#EAF1FB` |
| grey | `#555555` | `#F0F0F0` |

Badge: alert `#D32F2F`, ok `#2E7D32`. On ink: `#FFFFFF` / `#BDBDBD`.
Scrim: `rgba(17,17,17,0.40)`.

**State → colour rules**

- Quantity: green = normal or enough; amber = `Low` or under 25 %; red = 0 or short.
- Picker count: green + check + "Matches sheet"; red + alert + "N short / N over".
- Direction: **IN is blue**, **OUT is red** (tag and icon circle alike).
- Progress fill green; done green check; problem red; waiting/stale amber.
- Active tab: green icon + label + a 4 dp dot.
- Destructive: white pill, red text.
- Fill level: Empty = muted, Low = amber, Half = green, High = green, **Full = red**.
  A full rack is a warning, not a success.

**Three colours you must not use.** The design exports contain
`#1a56db`, `#000000` and `#767676`. These are Chrome's UA defaults leaking
through `<a>` anchors and unstyled `<button>`/`<input>` overlays — they are not
tokens, and `src/theme/__tests__/contrast.test.ts` asserts they never appear in
the palette. See `design/INVENTORY.md` for the full account.

Dark values are declared in the export but **no dark screens exist yet**. The
dark palette is wired up and ready; the primitives stay theme-aware so it works
when the screens arrive.

### 2.2 Space

4 dp grid. `gutter` is a **flat 20** at every breakpoint (verified at 360, 412,
800 portrait and 800×360 landscape); only the 1280-wide two-pane frames drop the
outer padding, because the panes supply their own — 24 on `7 — Home, tablet`,
20 on the `22 — Sheets two-pane` list pane, 16 on the Sheets detail pane.

**Tablet portrait caps the column at 640.** All five 800 × 1280 frames — `7 —
Home`, `22 — Sheets`, `8 — Racks`, `29 — My work`, `31 — Count` — inset the
screen by 80 a side and keep the 20 gutter inside, and their headers inset by
100. So `useLayout().contentMax` is 640 and the column is centred; nothing else
about those frames changes.

**The two wide arrangements.** At 1280 × 800 and at 800 × 360 the frames draw a
nav rail down the left — 97 wide with a brand disc and an active dot, or 81 with
neither — and lay the body out in two columns, 24 apart at 1280 and 16 in
landscape. In landscape the root header collapses to one 64-high row with the
caption beside the title. `22 — Sheets two-pane` splits into the 420-wide list
and Sheet detail; `7 — Home, tablet` and `7 — Home, landscape` put the quick
actions and Needs attention left, the stat row and Recent sheets right; the
picker draws its finder plate left and its context right. The rail navigates
through the same `useGo` the tab bar uses.

| Token | Value |
|---|---|
| gutter | 20 |
| cardPad (staff) | 16 |
| cardPad (picker) | 20 |
| betweenCards | 10 |
| betweenSections | 24 |
| labelToValue | 4 |
| iconToText / rowsInCard | 12 |
| headerTop / headerBottom | 20 / 12 |
| searchInset | 14 |
| tabDotGap | 2 |
| grid | 4 |

`useLayout()` keeps its shape and now reports a flat `gutter`, plus
`isTwoPane` for the 1280 frames.

### 2.3 Radii, borders, elevation

| Token | Value |
|---|---|
| `pill` | 999 — every button, tag, chip, outlined rack pill |
| `card` | 20 |
| `input` | 16 |
| `photoStaff` / `photoPicker` | 10 / 12 |
| `progress` | 2 |
| `sheetTop` | 28 |
| `invertedHeaderBottom` | 24 |

Borders: 1 px `#E6E6E6` cards, 1 px ink rings, and **2 px** for the rack-code
pill. (The designer's own token board says 3 px; every rendered frame says 2 px,
so 2 px ships. See `borders.rackCodePill` in the token JSON.)

**Elevation: none, everywhere** — except `bottomSheet`
(`0 -8 32 rgba(17,17,17,0.16)`).

### 2.4 Component sizes

| | |
|---|---|
| primary button | 56 |
| picker button | 60 |
| Home tile | 88 |
| secondary button | 48 |
| text button | 44 |
| chip | 40, 12 px sides (48 hit) |
| round icon button | 40 disc, 20 icon, 48 hit overhanging by 4 |
| status tag | 24, 10 px sides |
| empty-state disc | 66 (the export's 64 is the content box; RN is border-box) |
| rack code | 28 staff / 52 picker, 2 px ring |
| search + input | 48, 14 px glyph inset |
| list icon | 20 glyph in a 36 circle |
| header row | 40 |
| tab bar | 56, icon 22, dot 4 |
| progress | 4 |
| picker counter | key 60, box 52 |
| photo frame | 48 staff / 64 picker |
| minimum tap | 48 |

### 2.5 Typography

**Onest** (SIL OFL 1.1), weights 400 / 500 / 600. There is no bold — `600` is
the heaviest. Files: `assets/fonts/Onest-{Regular,Medium,SemiBold}.ttf`,
static instances cut from the Onest variable font, registered for iOS
(`Info.plist` `UIAppFonts` + Xcode resources) and Android (`assets/fonts`).

The declared fallback chain is `Onest, "Noto Sans", "Noto Sans Telugu",
"Noto Sans Devanagari", system-ui, sans-serif`. Onest carries **no Telugu or
Devanagari glyphs** — verified against its cmap — so the localised boards in
`design/pages/08-responsive.html` render entirely in the fallback. This is the
reason the picker scale exists.

**Staff scale** (`staffType`, verbatim from the design):

| Role | size/lineHeight | weight | notes |
|---|---|---|---|
| `root` | 24/30 | 500 | screen title |
| `child` | 13/16 | 500 | caps, 0.8 tracking — section kicker |
| `ctitle`, `sheet`, `amount` | 16/22 | 500 | card title |
| `section`, `btn`, `chip` | 15/20 | 500 | |
| `body` | 14/20 | 400 | |
| `bodym` | 14/20 | 500 | |
| `cap`, `capm`, `lab`, `btn2` | 13/18 | 400/500 | |
| `tag` | 12/14 | 500 | caps, 0.6 tracking |
| `badge` | 12/14 | 500 | |
| `stat` / `stat2` | 22/26, 20/24 | 500 | |
| `input` | 15/20 | 400 | |
| `tab` | 11/14 | 500 | |

**Picker scale** (`pickerType`) — nothing below 15 except `tag` (12), `tab`
(11) and the Count column label (13):

| Role | size/lineHeight | weight |
|---|---|---|
| `pchild` | 15/20 | 500, caps 0.8 |
| `pname` | 18/24 | 500 |
| `pmeta` / `pmetam` | 15/20 | 400 / 500 |
| `pbtn` | 16/20 | 500 |
| `pkey` | 20/24 | 500 |
| `pcode` | 32/36 | 600 |
| `pcount` | 36/40 | 600 |

**How the two scales are wired.** `<T>` takes `scale?: 'staff' | 'picker'`,
defaulting to `staff`. The design's `pickerMap` is applied automatically, so a
staff role like `ctitle` resolves to `pname` under the picker scale without the
screen knowing. Picker screens pass `scale="picker"`.

`<T>` also accepts the older role names — `typeScale` / `pickerScale` map
`hero`, `display`, `h1`… onto the design roles: `hero` → `pcount`,
`h1` → `root`, `label` → `child` (the caps kicker), `caption` → `cap`,
`numeral` → `amount`; see `roleMap` in `src/theme/tokens.ts`. They are an
alias set, not a second API, and nothing new is written in them. The additive
design roles (`tag`, `badge`, `tab`, `btn`, `chip`, `amount`, `stat`) exist so
primitives can name real design roles.

**Rules**

- Max 4 distinct sizes per screen. Exceptions: tag 12, badge 12, tab label 11.
- Minimum 13 (staff). Picker never below 15 outside tag/tab/Count label.
- OS font scaling caps at **1.3×**. `08-responsive.html` has a board of 130 %
  frames proving that is the ceiling before rows wrap. The reflows that board
  shows are built: the Home tile label truncates with a tail ellipsis, the three
  stat cards become content-width and wrap (`7, Home, 130 %`), a rack code
  shrinks to 80 % before it would truncate, and a pair of tags stacks rather
  than clip — a tag's words are its meaning. `useLayout().isLargeText` switches
  the arrangement at **1.2**, not 1.3, because the first tile label already
  truncates there and a user at 1.2 must not see a clipped word. The Gallery's
  `130 %` board renders the ten most sensitive components at the ceiling.
- Numerals are tabular everywhere.
- Stat values: 22/26; if all three do not fit, **all three** drop to 20/24.
  Never abbreviated — `1,24,500`, not `1.2L`.

### 2.6 Optical pill centring

Onest is not vertically centred by `justifyContent: center`. The design puts
the text baseline at **0.62 × the pill height**:

```
top = 0.62h − (h/2 + 0.33 × size)
```

with Onest metrics `ascent 0.97, descent 0.31, cap 0.71, x 0.53`. The one
exception is the **picker rack code**: 32 pt in a 52 pill is cap-centred,
because 0.62 h would sit it 5 px high. `pillCentring.offset(h, size)` in
`tokens.ts` and `RackTag` implement both. (The v2 name `RackPill` is gone —
Step 12 deleted the alias; `RackTag` is the board's name.)

## 3. Component anatomy

Straight from the design's `anatomy` block:

- **Row** — `[frame 48 staff / 64 picker, centred on the text block]`
  `[title 16/22 (2 lines with a frame), sub 13/18, tags 24 with 8 above]`
  `[trailing: qty + chevron 20, right-aligned, centred on the block]`
- **List icon** — 20 glyph in a 36 circle.
- **Header buttons** — 40 disc, 20 icon, 48 hit area overhanging by 4.
- **Search** — 48 high, icon 20 at 14 from the left edge, scan icon mirrored
  at 14 from the right.
- **Tab bar** — five equal items, icon 22, label 11/14 500, 4 px dot 2 below
  the label.
- **Progress** — 4 high, radius 2, green.
- **Stat cards** — label 13, value 22, unit 13; widths follow content, gap 10.
- **Summary card** (detail screens) — one card, columns of label 13 over
  value 16 + unit 13.

### Motion and haptics

Press 100 ms ease-out · sheet 220 ms `cubic-bezier(.2,.8,.2,1)` · toast in 180,
hold 4000, out 140 · reduced motion is fade only. Only opacity and
`translateY ≤ 8` are permitted. Success haptic `[80]`; error
`[40,60,40,60,40]`.

### Copy

Root title ≤ 2 words, one line · child title is the object, uppercase · staff
captions are only a number or a time · picker instructions ≤ 4 words · buttons
are verb + object, second line a number only · **separators are a comma or a
second line, never a middle dot.**

## 4. Primitives (`src/ui/primitives.tsx`)

One component per design element, and no aliases: a primitive that exists
only to keep an older call site compiling is a second version of the truth.

| Primitive | New look |
|---|---|
| `AppHeader` | white, hairline under, 24/30 title, 13/18 secondary sub, round disc buttons |
| `Card` | 20 radius, 1 px border, **no shadow**, 16 pad (20 picker) |
| `Row` | 48 min, 12 icon-to-text |
| `Pill` | status tag: 24 high, 12 caps on 0.6 tracking, **tint fill** + status text (was a solid or outlined pill) |
| `RackTag` | outlined black pill, 28 staff / 52 picker with a **2 px** ring, cap-centred on picker |
| `PrimaryButton` | solid **ink** pill, 56, white label (was accent) |
| `SecondaryButton` | white pill, 1 px ink border, 48 |
| `RoundButton` | **new** — 40 bordered disc, 20 glyph, 48 hit |
| `Progress` | **new** — 4 high, radius 2, green on the grey track |
| `TabBar` | **new** — 56 high, five items, green active icon + label + 4 px dot |
| `SearchField` | 48 high, 16 radius, muted 20 icon |
| `Field` | 48 default, 16 radius, 2 px ink focus ring, 2 px red error ring |
| `FillBar` | five blocks filling 0/1/3/4/5; Empty muted, Low amber (the *icon* tone `#B26A00`), Half/High green, Full red |
| `Stat` | label/unit 13 secondary, value 22 |
| `Banner` | 20-radius bordered card with a 36 px status-tinted circle; optional `sub` line and `action` |
| `Toast` | ink **pill** |
| `BottomSheet` | 28 top radius, scrim `rgba(17,17,17,.40)`, the only shadow |
| `Skeleton` | `#EEEEEE` |

`Field`'s label-to-box gap is `labelToValue` (4), not 8 — measured on every
frame with a labelled field.

Three more, added in Step 9b off the `06-staff-inventory` frames: `Pill`
takes an optional `onPress` + `a11yLabel` so a status tag can be a control
(`26 — User detail` puts the account switch on its header tag); `EmptyState`
takes an `iconTone` (the two failure states draw a red glyph) and an
`outline` action (`13 — No match` outlines its pill where `13 — Empty, FM`
fills it).

Added to close gaps found against the board: `Toggle` (52 × 32, green/grey),
`SuccessPlate` (72 green disc on a successful read), `OutlinedTag`,
`TertiaryButton`, `PrimaryButton variant="outline" | "destructive"`,
`RoundButton muted | onInk`, `ChildHeader`, `InvertedHeader`, `toneForTag`,
and an optional `onScan` affordance on `SearchField`.

The app **is** the design's five-tab shell: `src/platform/tabbar.tsx` is the
`tabBar` renderer for `@react-navigation/bottom-tabs` (Step 7), and
`platform/tabMetrics.ts` holds its measured geometry because the renderer
itself imports `lucide-react-native`, whose untranspiled `.mjs` jest cannot
parse. Flow screens hide it through `hiddenFor(route)`, which the renderer
honours by returning `null` — `BottomTabView` does not apply `tabBarStyle` to
a custom `tabBar` itself.

## 5. Icons

Whitelist unchanged: `plus, search, bell, printer, scan-line, qr-code,
chevron-right, chevron-left, x, check, minus, alert-triangle, package, boxes,
archive, user, users, settings, log-out, refresh-cw, camera, mic, play, square,
arrow-down-to-line, arrow-up-from-line, clipboard-list, inbox, history,
map-pin, image, moon, sun, globe, info`.

Sizes: **20** is the design default, **22** for tab icons, 32 for empty-state
glyphs — and every glyph is drawn at a **1.75** stroke, not 2.

Icons never appear without a text label except back, close, bell,
chevron, and the picker Problem glyphs (which have a word under them).

## 6. Screen → design frame

Full mapping in `design/INVENTORY.md`. Screens with **NO DESIGN — ask**:

| Screen | Question |
|---|---|
| `EditGodownScreen` | The export has no godown / warehouse-settings screen. Does `6 — Settings` cover it? |
| `dev/GalleryScreen` | Dev-only; not part of the product design. |
| `inbox/RecentSection` | No dedicated frame; reuses the `5 — List` row style. Confirm. |

## 7. Do / don't

- No raw `Text` — only `<T>`.
- No `fontSize:`/`fontFamily:` literals outside `theme/`.
- No hardcoded hex in `src/screens` or `src/ui` — the Jest hex-scan enforces it.
- **No status colour without an icon or a word.**
- No elevation on cards. If something needs to float, it is a bottom sheet.
- No grey text below 13 pt; never grey-on-grey under 4.5:1.
- Picker screens never drop below 15 pt outside tag/tab/Count label.
- Gutter owns horizontal position: no `marginHorizontal` on primitives (only
  `bleed` escapes); sibling spacing via `Stack`, never margins.
- Numbers always carry a unit.
- 48×48 minimum taps.
- The print palettes in `RackQr`, `LabelsPdf` and `media/labels.ts` are the one
  hex exception: a printed label must look identical in both themes.

## 8. Platform adapters

`src/platform/` is the only place `Platform.OS` is allowed to matter, one
module per behaviour, each with a tiny API and a header explaining the rule:

| Module | API |
|---|---|
| `press.ts` | `pressFeedback(shape, colour)` / `rippleFor(shape, colour)` / `pressedStyle(shape)` / `pressRadius` |
| `haptics.ts` | `tapLight()`, `success()`, `error()`, `select()`, `setHapticsEnabled()`, `hapticsEnabled()` |
| `confirm.ts` | `confirm({title, body?, ok, cancel?, destructive?}): Promise<boolean>` |
| `sheet.tsx` | `BottomSheet` — Animated + PanResponder, 220 ms spring, drag and back-button dismiss, `KeyboardShell` body |
| `navigation.ts` | `stackScreenOptions`, `fullBleedScreenOptions`, `hiddenFor`, `tabScreenOptions`, `statusBarStyleFor` |
| `back.ts` | `resolveBack()`, `backContextFrom()`, `registerBackHandler()`, `useRootBack()`, `exitApp()` |
| `tabbar.tsx` | `TabBar` renderer for `@react-navigation/bottom-tabs` |
| `tabMetrics.ts` | the bar's measured geometry — unit-tested, because the renderer is not parseable by jest |
| `edges.ts` | `useEdges()`, `bottomClearance()`, `SystemBars`, `statusBarStyleForSurface()` |
| `systemBars.tsx` | `useScreenBars(surface)`, `ScreenBars`, `activeSurface()` |
| `scroll.ts` | `scrollDefaults`, `scrollProps`, `refreshControlProps`, `androidTextMetrics` |
| `keyboard.tsx` | `KeyboardShell`, `keyboardScrollProps`, `returnKeyFor(kind)` |
| `sheetMath.ts` | the sheet's pure geometry — unit-tested, no mounting |

Rules that follow from it:

- Every pressable goes through `pressFeedback` / `pressedStyle`. No screen
  destructures `pressed` or writes the dim itself — `grep -rn "({pressed})"
  src` is empty (Step 11 removed the last seven).
- The bottom inset has one owner per surface: `bottomClearance()` in
  `Screen`'s trailing spacer, in `BottomBar`, and nowhere else. The tab bar
  is a **flow** sibling of the scene, not an overlay, so a list must not add
  its own inset — a list that did would scroll 56 px of nothing. What the
  spacer is for is the tab bar being *hidden* on a flow screen.
- The return key is a property of the field's role, not its label:
  `returnKeyFor('email') → next`, `'password' → go`, `'search' → search`,
  `'numeric' → done`. Only `search` and `done` blur.
- Android's hardware back has one meaning at a time and the order is data
  (`resolveBack`): close the sheet, else let the stack pop, else go to the
  Home tab, else exit. iOS has no back key; the same precedence is reached
  there by the edge swipe plus `beforeRemove`.
- Per-screen system bars: the **declaration** is per screen
  (`useScreenBars(surface)`, called by `Screen` from its `dark` prop) and the
  **application** is single (`ScreenBars` at the root), because Android's
  edge-to-edge library drives a window flag while iOS's is per screen.

- iOS presses dim to 0.72; Android gets a bounded ripple masked to the shape's
  radius, so the mask follows the outline rather than the bounding box.
- Haptics: iOS asks the Taptic Engine (`impactLight`, `notificationSuccess`,
  `notificationError`, `selection`); Android vibrates the patterns in
  `haptic` — `[80]` for success, `[40,60,40,60,40]` for error, and a 10 ms tick
  for tap and select, which is as close as a motor gets to a click.
- `confirm` never rejects. A dismissed dialog is `false`.
- **The status bar has exactly one owner: react-native-screens.** Two modules
  demand opposite values of `UIViewControllerBasedStatusBarAppearance` —
  RN core's `StatusBar.setBarStyle` asserts unless it is `NO`;
  `RNSScreenWindowTraits` asserts unless it is `YES`. Using both guarantees one
  of the two red screens. We use **`YES`**, because the native stack gives
  per-screen control and `FindScanScreen` needs light glyphs over its dark
  camera plate. So: no `StatusBar.setBarStyle`, no `<StatusBar barStyle>`, and
  no `StatusBar` import from `react-native` anywhere in `src` or `App.tsx`.
  The appearance is set only by `statusBarStyle` on a `Stack.Screen`, resolved
  from the palette by `statusBarStyleFor`. Enforced by
  `src/platform/__tests__/statusBarOwnership.test.ts`.
- Android draws edge to edge via the theme (`styles.xml`), not from JS: the
  bars are transparent and contrast enforcement is off. Note that
  `react-native-edge-to-edge@1.8` exports a `<SystemBars>` component but
  **no** `enableEdgeToEdge()` — older versions had one, and calling it would
  be a silent no-op. `<SystemBars>` is Android-only here.
- Fonts: Onest carries no Telugu or Devanagari glyphs, so those languages set
  the whole line in Noto rather than mixing metrics. React Native cannot take
  a CSS font stack, so `useLang()` picks the family per language. Two families
  ship: **Onest** (400/500/600, the whole app) and **Noto** for Telugu and
  Devanagari. Step 12 deleted Archivo, which nothing referenced since Step 5
  moved type onto Onest.

## 9. Proving parity

The token layer is checked against the rendered board, not against prose.
Reference PNGs of both system boards, at 2x, live in `design/renders/step1/`
(generated, gitignored). `src/theme/__tests__/designParity.test.ts` asserts the
measured values, so a refactor cannot quietly move a number back onto the 4 dp
grid or "correct" the rack pill to the designer's 3 px.

**The screen-level audit is `docs/PARITY.md`**: all 34 screens, the frames
designed for each, the frames the app draws, and the open gaps with their
measurements.

**The one token the frames contradict is the finder plate, and it was set
rather than measured (Step 12b).** Measured off the renders it is 459 high on
the staff phone frame, 239 on the picker at 360, 299 at 412 and 271 in
landscape. Those phone numbers are *odd* — off the 4 dp grid — so they are the
output of a layout rule in the export, not constants, and the rule is not
recoverable from a 2× PNG. So `slots.finderPlate` (200) is the staff inset
plate and `slots.finderPicker = {phone: 240, wide: 300, landscape: 272}` is the
picker's, read through `useLayout()`; each is within 1–3 px of its frame except
the staff one, and the token says why. `docs/PARITY.md` §B has the table and
the reasoning.

Three places where the designer's own token board and the rendered frames
disagree. **The frames win**; the designer's values are flagged in
`design/tokens/ar-range-tokens.json` under `crossCheck`.

| Item | Designer board | Rendered frames | Shipped |
|---|---|---|---|
| Rack-code pill border | 3 px | 2 px | **2 px** |
| Fill gauge, Low | not stated | 1 of 5 segments | **1** |
| Fill gauge, amber | `#8A5200` (text) | `#B26A00` (icon) | **icon tone** |

## 10. Regenerating

The exports are multi-megabyte single-file bundles with base64-inlined assets;
`.gitattributes` marks them `-diff`. To re-extract: render each file in headless
Chromium, walk every element inside each `div.v2-screen` (the phone frames —
**not** the canvas chrome around them), read the computed styles, and reconcile
against the "Tokens JSON" board in `design/pages/02-system.html`.