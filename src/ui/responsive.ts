import {useWindowDimensions} from 'react-native';

/**
 * Responsive rules (DESIGN SYSTEM v3, Part E).
 *
 * The Round 5 design uses a **flat 20 dp gutter at every breakpoint** —
 * verified at 360, 412, 800 (tablet portrait) and 800x360 (landscape) in
 * `design/pages/08-responsive.html`. Only the 1280x800 two-pane frames drop
 * the outer padding entirely, because the panes supply their own.
 *
 * Grids use `flexBasis: `${100 / columns}%`` — never fixed widths.
 */
export interface LayoutInfo {
  width: number;
  height: number;
  isCompact: boolean;
  isRegular: boolean;
  isWide: boolean;
  isTablet: boolean;
  isLandscape: boolean;
  /** Screen gutter. Flat 20 — see note above. */
  gutter: number;
  /** Grid columns: tablet 3, wide 2, else 2. */
  columns: number;
  /** True on the 1280-wide two-pane frames. */
  isTwoPane: boolean;
}

export const GUTTER = 20;
export const GUTTER_COMPACT = GUTTER;
export const GUTTER_REGULAR = GUTTER;
export const GUTTER_WIDE = GUTTER;

/** Width at which the design switches to the two-pane layout. */
export const TWO_PANE_MIN_WIDTH = 1100;

export function layoutFor(width: number, height: number): LayoutInfo {
  const isCompact = width < 360;
  const isRegular = width >= 360 && width < 430;
  const isWide = width >= 430 && width < 700;
  const isTablet = width >= 700;
  return {
    width,
    height,
    isCompact,
    isRegular,
    isWide,
    isTablet,
    isLandscape: width > height,
    gutter: GUTTER,
    columns: isTablet ? 3 : 2,
    isTwoPane: width >= TWO_PANE_MIN_WIDTH,
  };
}

export const gridCellStyle = (columns: number) =>
  ({flexBasis: `${100 / columns}%`} as const);

/** Read current layout. Re-renders on rotation / window change. */
export function useLayout(): LayoutInfo {
  const {width, height} = useWindowDimensions();
  return layoutFor(width, height);
}
