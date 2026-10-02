import type {ViewStyle} from 'react-native';

import type {Colors} from '../theme';
import {buttonMetrics, mono, radius, slots, space} from '../theme/tokens';

/**
 * BUTTON GEOMETRY — the one place a button's height is decided.
 *
 * These live outside `primitives.tsx` on purpose. A stretched button is a
 * layout bug, and a layout bug has to be assertable: `primitives.tsx` imports
 * `lucide-react-native`, whose untranspiled `.mjs` cannot be parsed by jest, so
 * a test could never look at the *resolved* style of a `PrimaryButton` and
 * could only grep the source. That is how the Home STOCK IN / STOCK OUT pills
 * came to fill a quarter of the screen each with nothing failing.
 *
 * `primitives.tsx` spreads `buttonStyles(color)` into its own sheet, so there
 * is exactly one definition and no second copy to drift.
 *
 * THE RULE
 *
 *   a button's height is `height`, from `buttonMetrics` — never `flex`,
 *   never `minHeight` alone
 *
 * `flex` is how a 56 px pill becomes 250 px: inside a column that grows (a
 * `Screen` body with `flexGrow`, a `Stack` in a flex parent, a
 * `pressFeedback` wrapper) `flex: 1` hands the button every spare pixel.
 * `height` beats that outright, so no button style below sets `flex`, and
 * `buttonStyle.test.ts` fails the moment one of them does.
 */

/** Variant flags a `PrimaryButton` can be rendered with. */
export interface PrimaryFlags {
  /** White pill, hairline border — the board's outline and destructive pills. */
  outline?: boolean;
  /** White pill with a red label — the pill itself stays white. */
  destructive?: boolean;
  /** The 88-high Home quick-action tile. */
  tall?: boolean;
  /** The 60-high picker pill (16/20 label). */
  picker?: boolean;
  /** @deprecated size is fixed; kept so old callers still compile. */
  md?: boolean;
  disabled?: boolean;
  busy?: boolean;
}

/** The pill height a set of flags resolves to. */
export const primaryHeightFor = (flags: PrimaryFlags = {}): number =>
  flags.tall
    ? buttonMetrics.tileHeight
    : flags.picker
      ? buttonMetrics.pickerHeight
      : buttonMetrics.primaryHeight;

export const buttonStyles = (color: Colors) => ({
  /** Primary — solid ink pill, white label, 56 high, 1 px ink ring. */
  primary: {
    height: buttonMetrics.primaryHeight,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.ink,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: slots.buttonGap,
    paddingHorizontal: space.x5,
    backgroundColor: color.ink,
  },
  /** Outline and destructive: white pill, hairline divider border. */
  primaryOutline: {
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.divider,
  },
  primaryMd: {height: buttonMetrics.primaryHeight},
  tile: {height: buttonMetrics.tileHeight, borderRadius: radius.card},

  /** Secondary — white pill, hairline divider border, 48 high. */
  secondary: {
    height: buttonMetrics.secondaryHeight,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: slots.buttonGap,
    paddingHorizontal: space.x5,
    backgroundColor: color.paper,
  },
  /** Tertiary — no pill, no border, icon + label. */
  tertiary: {
    minHeight: buttonMetrics.textHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: space.x2,
    paddingHorizontal: space.x2,
  },
  textBtn: {
    minHeight: buttonMetrics.textHeight,
    paddingHorizontal: space.x4,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  /** Disabled: filled disabled-grey pill with a matching ring, ink label.
   *  Measured on the board — a disabled-grey fill, not the sunken surface. */
  btnDisabled: {
    backgroundColor: mono.disabled,
    borderWidth: 1,
    borderColor: mono.disabled,
  },
  btnBusy: {opacity: 0.9},
  textBtnDisabled: {backgroundColor: color.sunken},
});

export type ButtonStyles = ReturnType<typeof buttonStyles>;

/**
 * The resolved style for a `PrimaryButton`, in the order it is applied.
 *
 * Exported so the height is assertable without rendering: the array flattens
 * to exactly the button's box, which is what the test in
 * `src/ui/__tests__/buttonStyle.test.ts` pins.
 */
export const primaryButtonStyle = (
  color: Colors,
  flags: PrimaryFlags = {},
): ViewStyle[] => {
  const s = buttonStyles(color);
  return [
    {...s.primary, height: primaryHeightFor(flags)},
    (flags.outline || flags.destructive) && s.primaryOutline,
    flags.tall && s.tile,
    flags.md && s.primaryMd,
    flags.disabled && s.btnDisabled,
    flags.busy && s.btnBusy,
  ].filter(Boolean) as ViewStyle[];
};

/** The resolved style for a `SecondaryButton`. */
export const secondaryButtonStyle = (
  color: Colors,
  flags: {disabled?: boolean; busy?: boolean} = {},
): ViewStyle[] => {
  const s = buttonStyles(color);
  return [
    s.secondary,
    flags.disabled && s.btnDisabled,
    flags.busy && s.btnBusy,
  ].filter(Boolean) as ViewStyle[];
};

/** Flatten a style array the way React Native does, for assertions. */
export const flattenStyle = (styles: Array<ViewStyle | false>): ViewStyle =>
  Object.assign({}, ...styles.filter(Boolean)) as ViewStyle;
