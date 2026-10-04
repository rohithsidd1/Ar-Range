/**
 * SHEET GEOMETRY — the pure maths behind the bottom sheet.
 *
 * Kept separate from the component so it can be unit-tested without mounting
 * anything. A sheet is positioned by translating its body down; a detent is
 * just a height the sheet settles to.
 */

export type Detent = 'content' | 'half' | 'full';

/** Fraction of the screen height each detent occupies. */
export const DETENT_FRACTION: Record<Detent, number> = {
  content: 0.5,
  half: 0.75,
  full: 0.92,
};

/** How far past the shortest detent a drag must go to dismiss. */
export const DISMISS_FRACTION = 0.3;

/**
 * Minimum sheet height in px. A sheet whose content has not measured yet
 * (async children) — or measures tiny — must still present a tappable body,
 * not a 10 % sliver. Round 3 #2.
 */
export const SHEET_MIN_HEIGHT = 240;

/** Clamp a settled sheet height to the minimum presentable body. */
export const clampSheetHeight = (height: number): number =>
  Math.max(height, SHEET_MIN_HEIGHT);

/**
 * The height of a detent, given the window height.
 *
 * `content` is a minimum: a sheet whose content is taller than its detent
 * grows to fit it. The ceiling is the `full` detent, **not** the window — a
 * sheet allowed to reach the window height leaves no grab area to drag it
 * back down, so it could never be dismissed.
 */
export const detentHeight = (
  detent: Detent,
  windowHeight: number,
  contentHeight = 0,
): number => {
  const target = DETENT_FRACTION[detent] * windowHeight;
  if (detent === 'content' && contentHeight > 0) {
    const ceiling = DETENT_FRACTION.full * windowHeight;
    return Math.min(Math.max(contentHeight, target), ceiling);
  }
  return target;
};

/**
 * Resolve the height a sheet should settle to after a drag.
 *
 * Picks the nearest detent to where the finger left off. `content` absorbs
 * the content height when it is taller than its own fraction.
 */
export const settleDetent = (
  detents: Detent[],
  dragHeight: number,
  windowHeight: number,
  contentHeight = 0,
): Detent => {
  if (detents.length === 0) return 'content';
  const heights = detents.map(d => detentHeight(d, windowHeight, contentHeight));
  let best = detents[0];
  let bestDelta = Number.POSITIVE_INFINITY;
  detents.forEach((d, i) => {
    const delta = Math.abs(heights[i] - dragHeight);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = d;
    }
  });
  return best;
};

/**
 * Whether a drag should dismiss the sheet.
 *
 * True when the finger is more than `DISMISS_FRACTION` of the window below
 * the shortest detent, or when it has been dragged upwards past `full`.
 */
export const shouldDismiss = (
  dragHeight: number,
  windowHeight: number,
  detents: Detent[],
  contentHeight = 0,
): boolean => {
  const shortest = detents.length
    ? Math.min(...detents.map(d => detentHeight(d, windowHeight, contentHeight)))
    : detentHeight('content', windowHeight, contentHeight);
  return dragHeight <= shortest * (1 - DISMISS_FRACTION);
};

/**
 * Translate offset for a given height, given the screen height. The sheet's
 * top edge sits `screenHeight - height` from the top, so a translate of 0
 * means fully open at that height.
 */
export const translateFor = (height: number, windowHeight: number): number =>
  Math.max(0, windowHeight - height);
