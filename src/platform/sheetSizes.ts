/**
 * SHEET SIZES — the one pure decision the bottom sheet makes.
 *
 * TrueSheet offers native sizes; the app asks for them the old way, as
 * detents, so no screen changed when the platform sheet was replaced. Mapping
 * detents to a native size index is arithmetic, so it lives here rather than
 * in the component: `sheet.tsx` imports the theme and `ui/T`, which pull in
 * native modules jest cannot mount, and this must stay runnable in a test.
 */

/** Ordered shortest to tallest. Kept so every caller compiles unchanged. */
export type Detent = 'content' | 'half' | 'full';

/** The native sizes every sheet offers: content-fitted, then full. */
export const SHEET_SIZES = ['auto', 'large'] as const;

/**
 * The size index a sheet opens at.
 *
 * A confirm/choice sheet — anything not ending at `full` — opens content-fitted
 * (`auto`); a form sheet opens full (`large`), because its fields and the
 * keyboard need the height. Both sizes stay draggable once open, which is what
 * replaces the old three-detent drag.
 */
export const sheetSizeIndex = (detents: Detent[]): number =>
  detents[detents.length - 1] === 'full' ? 1 : 0;