import {useWindowDimensions} from 'react-native';

import {slots} from '../theme/tokens';

/**
 * RESPONSIVE RULES — every breakpoint fact the Round 5 export states, as
 * constants, and `layoutFor()` as the one pure function that combines them.
 *
 * Everything here is MEASURED off a rendered frame in
 * `design/renders/step10/`, never chosen. The frames that justify each value
 * are named beside it.
 *
 * 360 / 412            phone. Gutter 20, single column, `Screen`'s own header.
 * 800 × 1280           tablet portrait. `7 — Home, tablet`, `22 — Sheets,
 *                      tablet`, `8 — Racks, tablet`, `29 — My work, tablet`,
 *                      `31 — Count, tablet`. EVERY one of them insets the
 *                      screen by 80 a side (`margin: 0 80px`) and keeps the
 *                      20 gutter inside it, and every header insets by 100
 *                      (`padding: 20px 100px 12px`). So the content column is
 *                      capped at **640** and centred — 600 of content plus the
 *                      gutter on each side. Nothing else changes: the quick
 *                      actions stay two-up, the stat cards stay a content-width
 *                      row, the rack cards stay one-up.
 * 1280 × 800           two-pane. `7 — Home, tablet`, `22 — Sheets two-pane`.
 *                      A 97-wide nav rail, then the content pane; Sheets splits
 *                      into a 420 list pane (421 with its hairline) and the
 *                      detail pane. Outer gutter 0 — the panes pad themselves
 *                      (24 on Home, 20 on the Sheets list).
 * 800 × 360            landscape. `7 — Home, landscape`, `22 — Sheets,
 *                      landscape`, `8 — Racks, landscape`, `29 — My work,
 *                      landscape`, `30 — Scan rack, landscape`. An 81-wide rail
 *                      with no brand mark, a single-row 64-high header, and a
 *                      two-column body 16 apart.
 *
 * Grids use `flexBasis: `${100 / columns}%`` — never fixed widths.
 */
export interface LayoutInfo {
  width: number;
  height: number;
  /** The OS text scale, as the window reports it. */
  fontScale: number;
  isCompact: boolean;
  isRegular: boolean;
  isWide: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  /**
   * The 800 × 360 frames: landscape AND at least a tablet-width window, and
   * not two panes. A 640 × 360 window keeps the phone arrangement, and
   * 1280 × 800 is two panes even though it is landscape as well.
   */
  isWideLandscape: boolean;
  /** 320 wide, or narrower. Stacks what would otherwise sit two-up. */
  isTiny: boolean;
  /** Text at or past the scale where the first label truncates. See below. */
  isLargeText: boolean;
  /** Screen gutter. Flat 20 — see note above. */
  gutter: number;
  /** Grid columns: tablet 3, wide 2, else 2. */
  columns: number;
  /** True on the 1280-wide two-pane frames. */
  isTwoPane: boolean;
  /** True wherever the frames draw the nav rail: two-pane and wide landscape. */
  showRail: boolean;
  /** Rail width: 97 on the two-pane frames, 81 in landscape. */
  railWidth: number;
  /** Rail item width, for the item's own box. 80 two-pane, 72 landscape. */
  railItemWidth: number;
  /**
   * Max width of the padded content column, or undefined for a full-bleed
   * screen. 640 on tablet portrait — see the note above.
   */
  contentMax?: number;
  /** Two-pane only: the width of the list pane (420; the frame adds a hairline). */
  twoPaneListWidth?: number;
  /** Gap between the two columns: 24 on the two-pane frames, 16 in landscape. */
  paneGap: number;
  /**
   * The picker finder plate's own geometry, which the 800 × 360 frame redraws:
   * `30 — Scan rack, landscape` gives the plate 272 of height in a 300-high
   * body, and a 200 × 80 reticle with 26 px corner arms, where the phone frames
   * give it a 216 × 132 reticle with 24.
   *
   * The three heights come from `slots.finderPicker` — 240 below 400 wide,
   * 300 from 400, and 272 in wide landscape. They are *set*, not measured:
   * see that token for why, and `docs/PARITY.md` §B for the numbers the
   * frames actually draw.
   */
  finder: {height: number; reticleWidth: number; reticleHeight: number; corner: number};
}

export const GUTTER = 20;
export const GUTTER_COMPACT = GUTTER;
export const GUTTER_REGULAR = GUTTER;
export const GUTTER_WIDE = GUTTER;

/** Width at which the design switches to the two-pane layout. */
export const TWO_PANE_MIN_WIDTH = 1100;

/**
 * The tablet content column, gutter included. Every 800 × 1280 frame insets
 * the screen by 80 a side and keeps the 20 gutter inside, so the column is
 * 640 wide and its content 600. Not 720: no frame in the export draws a form
 * or a detail screen at 800, so there is nothing to measure a wider cap on.
 */
export const CONTENT_MAX = 640;

/** The two-pane list pane, from `22 — Sheets two-pane`: 380-wide cards + 20. */
export const TWO_PANE_LIST_WIDTH = 420;

/** Nav rail widths, measured on the 1280 and the 800 × 360 frames. */
export const RAIL_TWO_PANE = 97;
export const RAIL_LANDSCAPE = 81;
export const RAIL_ITEM_TWO_PANE = 80;
export const RAIL_ITEM_LANDSCAPE = 72;

/** Column gap: 24 between the two-pane columns, 16 in landscape. */
export const PANE_GAP_TWO_PANE = 24;
export const PANE_GAP_LANDSCAPE = 16;

/** The 320 budget. Below this a two-up row cannot hold its own labels. */
export const TINY_WIDTH = 320;

/** A landscape window at least this wide is the tablet-turned frame. */
export const WIDE_LANDSCAPE_MIN_WIDTH = 700;

/**
 * The text scale at which the frames' wrap budget starts to bite.
 *
 * `maxFontScale` is 1.3 and the `360 × 800 at 130 % text` board proves that
 * is the ceiling — but the reflows it shows (the Home tile labels truncating,
 * the three stat cards dropping to two-up and then one-up) already happen at
 * 1.2: `Stock In` is 75 px of label in a 75 px slot at 1.3 and 69 px of it at
 * 1.2, which is the width the tile has. Waiting for 1.3 would ship a clipped
 * label to every user who sets 1.2, so the arrangement switches at 1.2 and the
 * 1.3 frames are the case it is designed against.
 */
export const LARGE_TEXT_SCALE = 1.2;

/** The width at which the picker plate steps up to its 300 (`30 — Scan rack` at 412). */
export const FINDER_WIDE_MIN_WIDTH = 400;

/**
 * Picker finder plate geometry: phone, phone-wide, landscape.
 *
 * The reticle numbers are measured off the frames (216 × 132 with 24 px
 * corners on the phones, 200 × 80 with 26 in landscape); the plate heights are
 * `slots.finderPicker`, which Step 12b set to the nearest grid value to what
 * the frames draw. Nothing here hard-codes a height.
 */
export const FINDER = {
  phone: {
    height: slots.finderPicker.phone,
    reticleWidth: 216,
    reticleHeight: 132,
    corner: 24,
  },
  wide: {
    height: slots.finderPicker.wide,
    reticleWidth: 216,
    reticleHeight: 132,
    corner: 24,
  },
  landscape: {
    height: slots.finderPicker.landscape,
    reticleWidth: 200,
    reticleHeight: 80,
    corner: 26,
  },
} as const;

export function layoutFor(
  width: number,
  height: number,
  fontScale = 1,
): LayoutInfo {
  const isCompact = width < 360;
  const isRegular = width >= 360 && width < 430;
  const isWide = width >= 430 && width < 700;
  const isTablet = width >= 700;
  const isLandscape = width > height;
  const isTwoPane = width >= TWO_PANE_MIN_WIDTH;
  // Two panes wins: 1280 × 800 is landscape on a tablet too, and those frames
  // draw the 97 rail and the 24 column gap, not the 81 and the 16.
  const isWideLandscape =
    isLandscape && width >= WIDE_LANDSCAPE_MIN_WIDTH && !isTwoPane;
  // The capped column is the tablet-portrait arrangement. The 1280 frames and
  // the 800 × 360 frames both lay their own body out and are left alone.
  const contentMax = isTablet && !isTwoPane && !isWideLandscape ? CONTENT_MAX : undefined;
  return {
    width,
    height,
    fontScale,
    isCompact,
    isRegular,
    isWide,
    isTablet,
    isLandscape,
    isWideLandscape,
    isTiny: width <= TINY_WIDTH,
    isLargeText: fontScale >= LARGE_TEXT_SCALE,
    gutter: GUTTER,
    columns: isTablet ? 3 : 2,
    isTwoPane,
    showRail: isTwoPane || isWideLandscape,
    railWidth: isTwoPane ? RAIL_TWO_PANE : RAIL_LANDSCAPE,
    railItemWidth: isTwoPane ? RAIL_ITEM_TWO_PANE : RAIL_ITEM_LANDSCAPE,
    contentMax,
    twoPaneListWidth: isTwoPane ? TWO_PANE_LIST_WIDTH : undefined,
    paneGap: isTwoPane ? PANE_GAP_TWO_PANE : PANE_GAP_LANDSCAPE,
    // Wide landscape first: 800 × 360 is both landscape and "wide", and the
    // landscape frames redraw the plate beside its context rather than under it.
    finder: isWideLandscape
      ? FINDER.landscape
      : width >= FINDER_WIDE_MIN_WIDTH
        ? FINDER.wide
        : FINDER.phone,
  };
}

export const gridCellStyle = (columns: number) =>
  ({flexBasis: `${100 / columns}%`} as const);

/**
 * Do the stat cards wrap instead of taking an equal share?
 *
 * `7, Home, 130 %` is the frame that answers this: at the ceiling text scale
 * the three cards are content-width and the third drops to a row of its own.
 * The same arrangement is what keeps 320 from clipping a stat card, since
 * three equal shares of 280 leave 86 for `1,24,500`.
 */
export const statsWrap = (l: LayoutInfo): boolean => l.isLargeText || l.isTiny;

/**
 * The centred content column, as a style. `undefined` on a phone, so the
 * common case costs nothing; on the tablet frames it is the whole rule —
 * `maxWidth: 640` plus `alignSelf: 'center'` reproduces `margin: 0 80px` at
 * 800 and leaves a narrower window full-bleed.
 */
export const contentColumnStyle = (max?: number) =>
  max ? ({maxWidth: max, alignSelf: 'center', width: '100%'} as const) : undefined;

/** Read current layout. Re-renders on rotation, window change or text scale. */
export function useLayout(): LayoutInfo {
  const {width, height, fontScale} = useWindowDimensions();
  return layoutFor(width, height, fontScale);
}
