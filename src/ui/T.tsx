import React, {useMemo} from 'react';
import {Text, type TextProps, type TextStyle} from 'react-native';

import {font, semantic, useColors} from '../theme';
import {
  labelRole,
  maxFontScale,
  typeForScale,
  type LabelRole,
  type Scale,
  type TextTone,
  type TypeRole,
  type TypeSpec,
  type TypeWeight,
} from '../theme/tokens';
import {androidTextMetrics} from '../platform/scroll';
import {useLang} from './useLang';
import {useTextScale} from './textScale';
import type {Lang} from '../store/persist';

/**
 * A design role, or one of the printed-label roles. The label scale is
 * deliberately outside `typeForScale` — a 41 pt rack code on paper is neither
 * a UI size nor a localisation concern — but `<T>` still resolves it, so a
 * screen can never spell out a font size to get at it.
 */
export type TVariant = TypeRole | LabelRole;

/**
 * The PRINTED-label roles — and deliberately NOT `code`.
 *
 * `code` is both a label role and a UI role, and the label won: `RackTag`'s
 * `<T v="code">` resolved to the 41 pt printed size inside a 28 pt pill, so every
 * rack capsule in the app drew its code about three times too big and spilling
 * out of the top and bottom of its own ring. The UI role is `code` in
 * `roleMap` — 13/18 staff, 32/36 picker — and the printed label asks for 41 pt
 * by name, as `labelCode`.
 */
const LABEL_ROLES: ReadonlySet<string> = new Set<LabelRole>([
  'labelCode',
  'zone',
  'meta',
  'tileCode',
  'tileZone',
  'tileMeta',
]);
export type TColor = TextTone;

export interface TProps extends Omit<TextProps, 'style'> {
  /** Type role — the ONLY sizes screens may use. Defaults to `body`. */
  v?: TVariant;
  /**
   * Which type scale to resolve the role against. Defaults to `staff`.
   * Picker screens pass `scale="picker"` so nothing drops below 15 pt —
   * Onest has no Telugu or Devanagari glyphs and the picker needs the room.
   */
  scale?: Scale;
  /** Semantic colour. Defaults to `primary`. */
  color?: TColor;
  align?: 'left' | 'center' | 'right';
  /** Adds tabular-nums (for numerals/codes rendered as T). */
  numeric?: boolean;
  /**
   * Force the text scale, overriding the OS setting.
   *
   * `maxFontScale` is 1.3 and the design proves that is the ceiling, but a
   * device can be anywhere below it — so the only honest way to review the
   * worst case is to render it. The Gallery's `130 %` section passes 1.3 and
   * the rest of the app never does: no screen may set it, so a real user can
   * never get a scale the design has not been reviewed at.
   */
  fontScale?: number;
  style?: TextStyle | TextStyle[];
  children: React.ReactNode;
}

/**
 * Resolve a weight to a family for the active language.
 *
 * English uses Onest. Telugu and Hindi use Noto, which only ships 400 and
 * 500, so `semibold` deliberately resolves to Medium rather than pretending
 * to be heavier.
 */
const weightToFamily = (w: TypeWeight, fallback: Lang) => {
  if (fallback === 'te') {
    return w === 'regular'
      ? font.notoTeluguRegular
      : font.notoTeluguMedium;
  }
  if (fallback === 'hi') {
    return w === 'regular'
      ? font.notoDevanagariRegular
      : font.notoDevanagariMedium;
  }
  return w === 'semibold'
    ? font.semibold
    : w === 'medium'
      ? font.medium
      : font.regular;
};

/**
 * The ONLY way to render text in `src/screens` and `src/ui`.
 *
 * OS font scaling is capped at `maxFontScale` (1.3x): the design's
 * `08-responsive.html` includes a board of 130 % frames proving that is the
 * ceiling before rows wrap and truncate.
 */
export const T: React.FC<TProps> = ({
  v = 'body',
  scale = 'staff',
  color = 'primary',
  align,
  numeric,
  fontScale,
  style,
  children,
  ...rest
}) => {
  const c = useColors();
  const s = semantic(c);
  const {lang} = useLang();
  // A subtree may force the scale (the Gallery's 130 % board); an explicit prop
  // beats the subtree, and otherwise the OS setting capped at `maxFontScale`.
  const subtreeScale = useTextScale();
  const spec: TypeSpec = LABEL_ROLES.has(v)
    ? labelRole(v as LabelRole)
    : typeForScale(scale, v as TypeRole);
  const resolved: TextStyle = useMemo(
    () => ({
      fontFamily: weightToFamily(spec.weight, lang),
      fontSize: spec.size,
      lineHeight: spec.lineHeight,
      letterSpacing: spec.letterSpacing,
      textTransform: spec.uppercase ? ('uppercase' as const) : undefined,
      fontVariant:
        numeric || spec.tabular
          ? (['tabular-nums'] as TextStyle['fontVariant'])
          : undefined,
      color:
        color === 'primary'
          ? s.text.primary
          : color === 'secondary'
            ? s.text.secondary
            : color === 'inverse'
              ? s.text.inverse
              : color === 'accent'
                ? s.status.out
                : color === 'ok'
                  ? s.status.ok
                  : color === 'warn'
                    ? s.status.warn
                    : color === 'bad'
                      ? s.status.bad
                      : color === 'info'
                        ? c.statusText.blue
                        : color === 'neutral'
                          ? c.statusText.grey
                          : s.text.primary,
      textAlign: align,
      ...androidTextMetrics(),
    }),
    [spec, numeric, color, align, s, lang, c.statusText],
  );
  return (
    <Text
      maxFontSizeMultiplier={fontScale ?? subtreeScale ?? maxFontScale}
      allowFontScaling
      style={[resolved, style]}
      {...rest}>
      {children}
    </Text>
  );
};