import {Platform, type PressableStateCallbackType, type StyleProp, type ViewStyle} from 'react-native';

import {buttonMetrics, radius} from '../theme/tokens';

/**
 * PRESS FEEDBACK — the one place the app decides what a press looks like.
 *
 * iOS has no ripple, so a press dims to 0.72. Android gets a bounded ripple
 * tinted with the hairline border colour, clipped to the shape's radius.
 *
 * Screens and primitives never write `Platform.OS` for this; they call
 * `pressFeedback('pill')` and take both halves:
 *
 *   android_ripple={ripple}
 *   style={s => [style, pressFeedback('pill')(s)]}
 *
 * `shape` is not decoration: it sets the Android ripple radius so the mask
 * follows the visible outline rather than the bounding box.
 */

export type PressShape = 'pill' | 'card' | 'row' | 'icon';

export interface RippleConfig {
  color: string;
  borderless: boolean;
  foreground: boolean;
}

/** Radius the ripple is masked to, per shape. */
export const pressRadius: Record<PressShape, number> = {
  pill: radius.pill,
  card: radius.card,
  row: 0,
  icon: buttonMetrics.roundButton / 2,
};

/**
 * The `android_ripple` prop for a shape. Borderless and foreground are both
 * off: a bounded, non-foreground ripple keeps the label above the ink so text
 * never bleeds.
 */
export const rippleFor = (
  shape: PressShape,
  borderColor: string,
): RippleConfig => ({
  color: borderColor,
  borderless: false,
  foreground: false,
});

/**
 * The pressed-state half of the feedback, for the `style` callback.
 *
 * `shape` is accepted so the call site reads symmetrically with `rippleFor`
 * and so a future Android scale-down can be per-shape; iOS dims regardless.
 * Keeping the parameter is deliberate — do not "simplify" it away.
 */
export const pressedStyle = (
  _shape: PressShape,
): (state: PressableStateCallbackType) => StyleProp<ViewStyle> =>
  Platform.OS === 'ios'
    ? ({pressed}: PressableStateCallbackType) =>
        pressed ? {opacity: 0.72} : null
    : () => null;

/**
 * Everything a pressable needs, in one object. The common case:
 *
 *   android_ripple={rippleFor('pill', color.divider)}
 *   style={s => [styles.x, pressedStyle('pill')(s)]}
 */
export const pressFeedback = (
  shape: PressShape,
  borderColor: string,
) => ({
  android_ripple: rippleFor(shape, borderColor),
  style: pressedStyle(shape),
});
