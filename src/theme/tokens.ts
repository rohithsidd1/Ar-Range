import {StyleSheet} from 'react-native';

/**
 * DESIGN SYSTEM v3 — tokens.
 *
 * Source of truth: `design/pages/` (the Claude Design Round 5 exports).
 * Every value below was extracted from the rendered frames and cross-checked
 * against the designer's own `ar-range-tokens-v2.json`; see
 * `design/tokens/ar-range-tokens.json` for the extraction, the measured
 * occurrence counts and the list of browser-UA colours that are NOT tokens.
 *
 * Do not hand-tune anything here. If a value is wrong, the design is wrong:
 * change `design/pages/` and re-extract.
 *
 * Mechanics carried over from v2 are unchanged: the `T` component, the `Icon`
 * wrapper, the lint bans on `fontSize:`/`fontFamily:` literals, `useLayout`
 * and the Gallery. Only the values are new.
 */

/* ------------------------------------------------------------------ */
/* Colour — monochrome chrome, status is the only colour               */
/* ------------------------------------------------------------------ */

/**
 * The design is monochrome by default. There is no brand accent: ink and white
 * carry the chrome, and colour appears only as a status tint that always
 * travels with an icon or a word (design rule: "every coloured element also
 * carries an icon or a word").
 */
export const mono = {
  ink: '#111111',
  white: '#FFFFFF',
  /** Card and page surface. Both are white in this design — cards are
   *  separated by 1 px borders, never by fill or shadow. */
  surface: '#FFFFFF',
  border: '#E6E6E6',
  /** Sunken / secondary fill. */
  sunken: '#F5F5F5',
  /** Captions, meta, labels, units, placeholders. 8.9:1 on white. */
  textSecondary: '#4A4A4A',
  /** Disabled text, chevrons, empty-level icons. */
  muted: '#6F6F6F',
  /** Text on ink, disabled borders. */
  disabled: '#BDBDBD',
  /** Progress track behind the green fill. */
  track: '#EEEEEE',
  /** Camera viewfinder plate. Measured in the frames, absent from the
   *  designer's token board — carried here so the scan surface is not lost. */
  cameraPlate: '#161616',
} as const;

/** Status text + tint. Red/green/amber/blue/grey, exactly as declared. */
export const status = {
  red: {text: '#C62828', tint: '#FDEBEB'},
  green: {text: '#2E7D32', tint: '#E8F5E9'},
  amber: {text: '#8A5200', icon: '#B26A00', tint: '#FFF4E0'},
  blue: {text: '#1E4FBF', tint: '#EAF1FB'},
  grey: {text: '#555555', tint: '#F0F0F0'},
} as const;

export type StatusName = keyof typeof status;

/** Notification count badge. */
export const badge = {
  alert: '#D32F2F',
  ok: status.green.text,
} as const;

/** Text sitting on an ink fill. */
export const onInk = {
  text: '#FFFFFF',
  secondary: mono.disabled,
} as const;

export const scrim = 'rgba(17,17,17,0.40)';

/**
 * Tag tone per status word. Screens read this instead of hard-coding a tone;
 * an unknown word falls back to `grey`.
 */
export const tagTone = {
  IN: 'blue',
  OUT: 'red',
  DRAFT: 'grey',
  'NEEDS PICKER': 'amber',
  ASSIGNED: 'blue',
  'IN PROGRESS': 'blue',
  'AT DESK': 'amber',
  DONE: 'green',
  CANCELLED: 'grey',
  PROBLEM: 'red',
  STALE: 'amber',
  FREE: 'green',
  BUSY: 'grey',
  INCOMING: 'blue',
  RESERVED: 'amber',
  LOW: 'amber',
  HALF: 'green',
  FULL: 'red',
} as const satisfies Record<string, StatusName>;

/* ------------------------------------------------------------------ */
/* Space — everything on a 4 dp grid                                   */
/* ------------------------------------------------------------------ */

/**
 * Fill gauge geometry, measured on the Racks and fill group.
 *
 * Five segments, and the filled count is **not** `level + 1`: Low fills one,
 * not two, and there is no two-segment state. The board renders
 * Empty 0, Low 1, Half 3, High 4, Full 5.
 */
export const fillSegments = [0, 1, 3, 4, 5] as const;

export const space = {
  /**
   * A DELIBERATE nothing, and on the scale so it can be written as one.
   *
   * Round 11 forbids a bare numeric padding in a screen file — a literal `0` is
   * how content ended up touching the header hairline — so "this edge is closed"
   * and "this element stands itself down" need a name like any other value. Used
   * where a zero is the decision: the permission card's two outer rows, a
   * section heading that is a sibling in a stack which already spaces its
   * children, and a body whose footer carries its own bottom clearance.
   */
  x0: 0,
  x1: 4,
  x2: 8,
  x3: 12,
  x4: 16,
  x5: 20,
  x6: 24,
  x7: 32,
  x8: 40,
  x9: 48,
} as const;

/** Layout conventions. Gutter is 20 in this design, not 16. */
export const layout = {
  /** Screen gutter. */
  gutter: 20,
  /** Card padding, staff. */
  cardPadding: 16,
  /** Card padding, picker. */
  cardPaddingPicker: 20,
  /** Gap between cards. */
  cardGap: 10,
  /** Gap between sections. */
  sectionGap: 24,
  /**
   * Gap between the finder plate and the rows under it. Off the 4 dp grid and
   * measured twice on `20 — Scanning`: plate 342–510, source row 516, search
   * 570. The same 6 sits between those two rows.
   */
  scanRowGap: 6,
} as const;

/* ------------------------------------------------------------------ */
/* Radii and borders                                                    */
/* ------------------------------------------------------------------ */

export const radius = {
  none: 0,
  /** Every button, tag, chip and outlined rack pill. */
  pill: 999,
  /** Cards. Bordered, never shadowed. */
  card: 20,
  input: 16,
  photoStaff: 10,
  photoPicker: 12,
  progress: 2,
  sheetTop: 28,
} as const;

/** Borders: hairline via StyleSheet; card 1 px divider; emphasis 2 px ink. */
export const hair = StyleSheet.hairlineWidth;
export const border = {
  card: 1,
  emphasis: 2,
  /**
   * The outlined black rack-code pill. Measured at 2 px on the Components
   * board and on every picker phone frame — the designer's own token board
   * says 3 px, which does not render. See `borders.rackCodePill` in
   * `design/tokens/ar-range-tokens.json`.
   */
  rackCode: 2,
} as const;

/* ------------------------------------------------------------------ */
/* Component sizes                                                      */
/* ------------------------------------------------------------------ */

export const buttonMetrics = {
  /** Staff pill button. */
  primaryHeight: 56,
  /** Picker pill button. */
  pickerHeight: 60,
  /** The 88-high Home quick-action tile. */
  tileHeight: 88,
  secondaryHeight: 48,
  textHeight: 44,
  /** Minimum tap target anywhere. */
  minTap: 48,
  /** Round icon button: 40 disc, 20 icon, 48 hit area. */
  roundButton: 40,
  roundHit: 48,
  roundIcon: 20,
  /** Filter chip. */
  chip: 40,
  chipHit: 48,
  /** Status tag. */
  tag: 24,
  /** Outlined rack-code pill, staff then picker. */
  rackStaff: 28,
  rackPicker: 52,
  /** Search field and text input. */
  input: 48,
  search: 48,
  /**
   * Status tag side padding. Measured at 10 on the Components board and on
   * every frame that carries a tag. Deliberately off the 4 dp grid: a 12 pt
   * tag needs 10 px of air to breathe at 24 high.
   */
  tagPadding: 10,
  /** Filter chip side padding. Measured at 12 on the Components board. */
  chipPadding: 12,
  /** Search glyph inset from each end. */
  searchInset: 14,
  /** List icon: 20 glyph in a 36 circle. */
  listIcon: 20,
  listIconFrame: 36,
  headerRow: 40,
  /** Tab bar. */
  tabBar: 56,
  tabIcon: 22,
  tabDot: 4,
  /** Progress bar. */
  progress: 4,
  /** Picker counter. */
  counterKey: 60,
  countBox: 52,
  /** Photo frames. */
  photoStaff: 48,
  photoPicker: 64,
} as const;

/* ------------------------------------------------------------------ */
/* Typography                                                           */
/* ------------------------------------------------------------------ */

export type TypeWeight = 'regular' | 'medium' | 'semibold';

export interface TypeSpec {
  size: number;
  lineHeight: number;
  weight: TypeWeight;
  uppercase?: boolean;
  letterSpacing?: number;
  tabular?: boolean;
}

/**
 * Two scales. `staff` is the default; picker screens pass `scale="picker"`
 * to `<T>` (via the picker primitives) so that nothing drops below 15.
 *
 * Onest has no Telugu or Devanagari glyphs, so localised screens render in
 * the fallback chain below. Picker sizes exist to keep those scripts legible —
 * that is the whole reason the picker scale is larger.
 */
export type Scale = 'staff' | 'picker';

/** Staff roles, verbatim from the design's `type` block. */
export const staffType = {
  root: {size: 24, lineHeight: 30, weight: 'medium'},
  child: {size: 13, lineHeight: 16, weight: 'medium', uppercase: true, letterSpacing: 0.8},
  sheet: {size: 16, lineHeight: 22, weight: 'medium'},
  ctitle: {size: 16, lineHeight: 22, weight: 'medium'},
  /**
   * The SECTION heading — the title that sits beside or above a block of rows:
   * `SectionHeader` everywhere (Lines, Catalog, Take from, Free pickers,
   * Settings, Notifications), the list groups (`New`, `Earlier`), and Home's
   * zone kickers.
   *
   * 15/20 in the frames, and too quiet for what it does: it is the only thing
   * naming the block below it, and at 15 medium it read as a caption — which is
   * how Home's came to be drawn as 13 pt caps in the first place. 17/23 medium
   * is sentence case, a step above the 16 pt card titles it introduces, and
   * still a clear step below the 24 pt screen title. This is the ONE role
   * changed, so the size increase lands on section headings and nowhere else.
   */
  section: {size: 17, lineHeight: 23, weight: 'medium'},
  body: {size: 14, lineHeight: 20, weight: 'regular'},
  bodym: {size: 14, lineHeight: 20, weight: 'medium'},
  cap: {size: 13, lineHeight: 18, weight: 'regular'},
  capm: {size: 13, lineHeight: 18, weight: 'medium'},
  lab: {size: 13, lineHeight: 18, weight: 'regular'},
  tag: {size: 12, lineHeight: 14, weight: 'medium', uppercase: true, letterSpacing: 0.6},
  badge: {size: 12, lineHeight: 14, weight: 'medium'},
  amount: {size: 16, lineHeight: 22, weight: 'medium'},
  stat: {size: 22, lineHeight: 26, weight: 'medium'},
  stat2: {size: 20, lineHeight: 24, weight: 'medium'},
  btn: {size: 15, lineHeight: 20, weight: 'medium'},
  chip: {size: 15, lineHeight: 20, weight: 'medium'},
  btn2: {size: 13, lineHeight: 18, weight: 'regular'},
  ctitle4: {size: 16, lineHeight: 22, weight: 'regular'},
  input: {size: 15, lineHeight: 20, weight: 'regular'},
  tab: {size: 11, lineHeight: 14, weight: 'medium'},
  tabon: {size: 11, lineHeight: 14, weight: 'medium'},
} as const satisfies Record<string, TypeSpec>;

/**
 * Picker roles, verbatim from the design's `p*` roles. Only `tag`, `tab` and
 * `countLabel` are allowed below 15.
 */
export const pickerType = {
  pchild: {size: 15, lineHeight: 20, weight: 'medium', uppercase: true, letterSpacing: 0.8},
  pname: {size: 18, lineHeight: 24, weight: 'medium'},
  pmeta: {size: 15, lineHeight: 20, weight: 'regular'},
  pmetam: {size: 15, lineHeight: 20, weight: 'medium'},
  pbtn: {size: 16, lineHeight: 20, weight: 'medium'},
  pkey: {size: 20, lineHeight: 24, weight: 'medium'},
  pcode: {size: 32, lineHeight: 36, weight: 'semibold'},
  pcount: {size: 36, lineHeight: 40, weight: 'semibold'},
  /** The one picker exception: the Count column label is 13. */
  countLabel: {size: 13, lineHeight: 18, weight: 'regular'},
  /** Unchanged from staff. */
  tag: staffType.tag,
  tab: staffType.tab,
} as const satisfies Record<string, TypeSpec>;

/** Raw role names the design actually uses — the v2 role names are mapped
 *  onto these below so screens keep compiling untouched. */
export type DesignRole = keyof typeof staffType;

/**
 * PRINT LABEL TYPE — the third scale, and the only one that is not UI.
 *
 * A rack label is a fixed printed object with its own type sizes, measured on
 * the label frames: `11 — Label` draws the code at 600 41/41 beside a
 * 500 16/20.8 zone line and a 400 14/18.2 godown line; `12 — All labels`
 * repeats the same three lines at 600 17, 500 13 and 400 13 inside a 137 x 91
 * tile. None of these sizes belongs to the staff or picker UI scales — a
 * label is paper, and it must look the same in both colour schemes.
 *
 * The line-heights below are the frames' own `line-height: 1` and `1.3`
 * multiplied out, so nothing here is invented.
 */
export const labelType = {
  /**
   * `11 — Label`: the big rack code — 41 pt, printed on paper.
   *
   * Named `labelCode`, NOT `code`. `code` is a UI role too (the rack capsule),
   * and while one name served both, every capsule in the app rendered its code
   * at this size — 41 pt of type inside a 28 pt ring. See `LABEL_ROLES`.
   */
  labelCode: {size: 41, lineHeight: 41, weight: 'semibold'},
  zone: {size: 16, lineHeight: 21, weight: 'medium'},
  meta: {size: 14, lineHeight: 18, weight: 'regular'},
  /** `12 — All labels`: the same three lines inside the small tile. */
  tileCode: {size: 17, lineHeight: 17, weight: 'semibold'},
  tileZone: {size: 13, lineHeight: 17, weight: 'medium'},
  tileMeta: {size: 13, lineHeight: 17, weight: 'regular'},
} as const satisfies Record<string, TypeSpec>;

export type LabelRole = keyof typeof labelType;

/**
 * Resolve a label role. Deliberately NOT part of `typeForScale`: the two UI
 * scales have rules the label scale has no business breaking — the picker
 * never drops below 15, and its largest size is the picker count — and a
 * 41 pt printed rack code is neither a UI size nor a localisation concern.
 */
export const labelRole = (role: LabelRole): TypeSpec => labelType[role];

/**
 * Which design role each v2 `<T v="...">` role resolves to, per scale.
 *
 * This is the seam that lets every screen change appearance without a single
 * line being touched in `src/screens`.
 */
const roleMap: Record<Scale, Record<TypeRole, TypeSpec>> = {
  staff: {
    // Picker count — the largest type in the app.
    hero: pickerType.pcount,
    // Stat card value. (The design's `anatomy` block still says 26; the
    // rendered frames are 22/26, so 22 is what ships.)
    display: staffType.stat,
    // Screen title.
    h1: staffType.root,
    // Oversized card title.
    h2: pickerType.pname,
    // Row / card title.
    h3: staffType.ctitle,
    body: staffType.body,
    bodyStrong: staffType.bodym,
    // Section kicker — caps, 0.8 tracking.
    label: staffType.child,
    /**
     * Group title inside a list card (`New`, `Earlier`) — the SECTION
     * heading. See `staffType.section` for why it is 17/23 and not the frames'
     * 15/20. Deliberately its own entry on both scales: on the picker it used
     * to alias `pmetam`, which is that scale's `bodyStrong` as well, so raising
     * the heading would have raised body text on every picker screen with it.
     */
    section: staffType.section,
    // Meta line.
    caption: staffType.cap,
    // Meta line in medium — the staff finder hint pill (`20 — Scanning`).
    capm: staffType.capm,
    // Trailing quantity on a row.
    numeral: staffType.amount,
    numeralLg: staffType.stat2,
    // Codes and inputs.
    mono: {...staffType.input, tabular: true},
    // Design roles the primitives use directly.
    tag: staffType.tag,
    badge: staffType.badge,
    /** Rack code: 13/18 medium on staff, 32/36 semibold on picker. */
    code: staffType.capm,
    tab: staffType.tab,
    btn: staffType.btn,
    btn2: staffType.btn2,
    chip: staffType.chip,
    amount: staffType.amount,
    stat: staffType.stat,
  },
  picker: {
    hero: pickerType.pcount,
    display: pickerType.pname,
    h1: staffType.root,
    h2: pickerType.pname,
    h3: pickerType.pname,
    body: pickerType.pmeta,
    bodyStrong: pickerType.pmetam,
    label: pickerType.pchild,
    section: {size: 17, lineHeight: 23, weight: 'medium'},
    caption: pickerType.pmeta,
    capm: pickerType.pmetam,
    numeral: pickerType.pname,
    numeralLg: pickerType.pname,
    mono: {...pickerType.pmeta, tabular: true},
    tag: pickerType.tag,
    badge: staffType.badge,
    code: pickerType.pcode,
    tab: pickerType.tab,
    btn: pickerType.pbtn,
    btn2: pickerType.pmeta,
    chip: pickerType.pmetam,
    amount: pickerType.pname,
    stat: pickerType.pname,
  },
};

export type TypeRole =
  | 'hero'
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'section'
  | 'caption'
  | 'capm'
  | 'numeral'
  | 'numeralLg'
  | 'mono'
  // Additive design roles. Existing screens keep working unchanged; these
  // exist so primitives can name the real design roles instead of borrowing.
  | 'tag'
  | 'badge'
  | 'code'
  | 'tab'
  | 'btn'
  | 'btn2'
  | 'chip'
  | 'amount'
  | 'stat';

/** Staff scale, kept as the default export for existing callers. */
export const typeScale: Record<TypeRole, TypeSpec> = roleMap.staff;

export const pickerScale: Record<TypeRole, TypeSpec> = roleMap.picker;

/** Resolve a v2 role for a given scale. */
export const typeForScale = (scale: Scale, role: TypeRole): TypeSpec =>
  (scale === 'picker' ? pickerScale : typeScale)[role];

/**
 * Direct access to a design role by name.
 *
 * `staffRole` resolves against the staff scale and `pickerRole` against the
 * picker scale. There is deliberately no combined `(scale, role)` accessor:
 * the scale is always explicit at the call site, and a function that quietly
 * ignored its `scale` argument would render the wrong size with no error.
 */
export const staffRole = (role: keyof typeof staffType): TypeSpec =>
  staffType[role];

export const pickerRole = (role: keyof typeof pickerType): TypeSpec =>
  pickerType[role];

/**
 * Minimum font size permitted anywhere. 13 for staff; the picker scale never
 * goes below 15 except `tag` (12), `tab` (11) and the Count column label (13).
 */
export const minFontSize = 13;

/**
 * OS font scaling is capped at 1.3x. The design's `08-responsive.html` has a
 * whole board of 130 % frames proving that is the ceiling before rows wrap.
 */
export const maxFontScale = 1.3;

/**
 * Optical pill centring. Onest is not vertically centred by a plain
 * `justifyContent: center`; the design puts the text baseline at 0.62 x the
 * pill height.
 */
export const pillCentring = {
  baselineRatio: 0.62,
  /** Padding-top offset for text of `size` inside a pill of height `h`. */
  offset: (h: number, size: number) =>
    Math.round(0.62 * h - (h / 2 + 0.33 * size)),
} as const;

/* ------------------------------------------------------------------ */
/* Fixed slot heights — the frame's anatomy, not just its colours      */
/* ------------------------------------------------------------------ */

/**
 * SLOT HEIGHTS, measured off the Components board in
 * `design/pages/02-system.html` — every specimen's inline style, not the
 * designer's token board (which disagrees in the places noted).
 *
 * A "slot" is a row whose height is fixed so that sibling columns share the
 * same rows: the stat card's label/value/unit rows, the summary card's two
 * rows, the tag row above a list card's tags. Primitives read these instead
 * of inventing padding, and `anatomy.test.ts` asserts each one against the
 * frame value recorded here.
 *
 * There is no `slots` block in `design/tokens/ar-range-tokens.json` — the
 * extraction only carries `size` — so this object is the executable form of
 * the board's slot geometry. Where a `buttonMetrics` value already names the
 * height, the slot references it rather than repeating the number.
 */
export const slots = {
  /** Stat card rows: label 18, value 26 (22/26 type), unit 18. */
  statLabel: 18,
  statValue: 26,
  statUnit: 18,
  /** Summary card rows (detail screens): label 18, value 22. */
  summaryLabel: 18,
  summaryValue: 22,
  /** Tag row inside list cards: 24 high, 8 above the tags. */
  tagRow: 24,
  tagGapAbove: 8,
  /** List row: 60 min staff, 72 picker. */
  rowMin: 60,
  rowMinPicker: 72,
  /** Icon-to-label gap inside pills (buttons, sheet actions): 10, off-grid
   *  and measured twice. `space` has no 10, so it lives here. */
  buttonGap: 10,
  /** Search field: icon inset 14 from each end (left via padding, right via
   *  the 48 scan button sitting flush). */
  searchPadLeft: 13,
  /** Stepper value cell: 80 min wide; keys sit 8 apart. */
  stepperValueMin: 80,
  stepperGap: 8,
  /** Photo frames: 48 and 64 are on the board; 96 is the label-preview size
   *  the brief names. The board shows no 96 radius, so it shares 12. */
  photoLarge: 96,
  /** Finder plate: 200 high; reticle 200 x 80, 24 corners; hint pill 32. */
  finderPlate: 200,
  reticleW: 200,
  reticleH: 80,
  reticleCorner: 24,
  hintPill: 32,
  /**
   * The staff finder, measured off `20 — Scanning` / `21 — Rack tiles`
   * (`design/renders/step8/`): 168 high above the source pills, 120 when the
   * plate stands alone (`20 — New barcode, FM`, `21 — Never received`), 26
   * corner arms and a 34-high hint pill.
   *
   * These two are the **scan chrome's** plate, and `ScanChrome` passes them
   * explicitly. The staff *inset* plate — the one `FindScanScreen` draws
   * inside its gutter — is `finderPlate` (200) above, which is what Step 12b
   * settled: see `finderPicker` for why the phone heights are set rather than
   * measured.
   */
  finderStaff: 168,
  finderStaffBare: 120,
  /**
   * THE PICKER FINDER PLATE, by width.
   *
   * The one place in the design system where the frames' own numbers could
   * not be recovered, so they were set (Step 12b). Measured off the renders,
   * the plate is **239** high at 360 × 800, **299** at 412 × 915 and **271**
   * in the 800 × 360 landscape. Those three are *odd* — off the 4 dp grid
   * everything else in the system sits on — which means they are the result
   * of a layout rule in the export rather than constants, and that rule is not
   * readable from a 2× PNG. So the plate takes the nearest grid value:
   * 240 / 300 / 272, each within 1–3 px of what the frame draws.
   *
   * The threshold is 400, not one of the shell's other breakpoints: it is
   * the width at which the frames change (360 and 412 are the two phone
   * frames, 800 the tablet and landscape ones), and a 412-wide phone is a
   * real device size rather than a design convenience.
   */
  finderPicker: {phone: 240, wide: 300, landscape: 272},
  reticleCornerStaff: 26,
  hintPillStaff: 34,
  /** Toast pill: 56 min high, 16 radius (not the full pill radius). */
  toastMin: 56,
  toastRadius: 16,
  /** Banner icon disc, empty-state disc and glyph. */
  bannerIcon: 36,
  /**
   * Empty-state disc, 66 across.
   *
   * Every empty frame in every board — `8 — Empty`, `13 — No match`,
   * `16 — Start`, `16 — Not in catalog`, `18 — Empty`, `24 — Problems, empty`,
   * `25 — Empty` — measures the disc at 66 x 66 with a 1 px ring. The export's
   * CSS sets 64 and adds the border OUTSIDE that box (content-box), so 64 is
   * the content size and 66 is what a reader sees. React Native measures
   * border-box, so the width has to carry the ring: 64 would render 64.
   */
  emptyDisc: 66,
  emptyIcon: 28,
  /** Headers: 20 side padding, 12 below, 40 rows, 92 child side slots. */
  headerPadH: 20,
  headerPadB: 12,
  headerRowH: 40,
  childSide: 92,
  /** Inverted header block: 20 padding, 12 gaps, 28 unit pill. */
  invertedPad: 20,
  invertedGap: 12,
  invertedUnitPill: 28,
  /** Skeleton blocks: sunken fill, 8 radius. */
  skeletonRadius: 8,
  /** Chip label-to-count gap. */
  chipGap: 6,
  /** `Segmented variant="pills"`: a 48 row holding 40-high pills. */
  pillSegH: 40,
  /**
   * The group's section header, measured off `8 — List` and `9 — Rack
   * detail`: a 20-high row, title left and count right, 14 above. The 14 is
   * off the 4 dp grid and is measured, not chosen — the parent column's own
   * 10 gap sits under it.
   */
  sectionRowH: 20,
  sectionRowTop: 14,
  /**
   * The live caption's green dot — `8 — List` and `22 — All` both draw
   * `Live` with an 8 px green disc 6 to its left. Off the 4 dp grid, and
   * measured twice on the same two frames.
   */
  liveDot: 8,
  liveDotGap: 6,
  /**
   * The printed rack label — `11 — Label`'s preview card: a 320 x 213 box,
   * 22 padding, 19 between the QR and the type, and a 128 QR. These are
   * print geometry, so they live beside the other measured slots rather than
   * in the component sizes: a label is a fixed object, not a responsive row.
   * The preview in `12 — All labels` is the same label at 137 x 91.
   */
  labelW: 320,
  labelH: 213,
  labelPad: 22,
  labelGap: 19,
  labelQr: 128,
  labelTileW: 137,
  labelTileH: 91,
  labelTilePad: 9,
  labelTileGap: 8,
  labelTileQr: 54,
} as const;

/* ------------------------------------------------------------------ */
/* Motion and haptics                                                   */
/* ------------------------------------------------------------------ */

export const duration = {
  fast: 100,
  base: 220,
  toastIn: 180,
  toastOut: 140,
} as const;

/** Only opacity and translateY <= 8 px transitions are permitted. */
export const motion = {
  maxTranslateY: 8,
} as const;

export const haptic = {
  success: [80],
  error: [40, 60, 40, 60, 40],
} as const;

/* ------------------------------------------------------------------ */
/* Semantic text tones used by <T color="...">                         */
/* ------------------------------------------------------------------ */

export type TextTone =
  | 'primary'
  | 'secondary'
  | 'inverse'
  | 'accent'
  | 'ok'
  | 'warn'
  | 'bad'
  | 'info'
  | 'neutral';

export type PillTone = 'neutral' | 'in' | 'out' | 'ok' | 'warn' | 'bad';
