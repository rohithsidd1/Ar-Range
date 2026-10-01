import React, {useMemo} from 'react';
import {Platform, Text, type TextProps, type TextStyle} from 'react-native';

import {font, semantic, useColors} from '../theme';
import {
  maxFontScale,
  status,
  typeForScale,
  type Scale,
  type TextTone,
  type TypeRole,
  type TypeSpec,
  type TypeWeight,
} from '../theme/tokens';

export type TVariant = TypeRole;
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
  style?: TextStyle | TextStyle[];
  children: React.ReactNode;
}

const weightToFamily = (w: TypeWeight) =>
  w === 'semibold' ? font.semibold : w === 'medium' ? font.medium : font.regular;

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
  style,
  children,
  ...rest
}) => {
  const c = useColors();
  const s = semantic(c);
  const spec: TypeSpec = typeForScale(scale, v);
  const resolved: TextStyle = useMemo(
    () => ({
      fontFamily: weightToFamily(spec.weight),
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
                  ? status.green.text
                  : color === 'warn'
                    ? status.amber.text
                    : color === 'bad'
                      ? status.red.text
                      : color === 'info'
                        ? status.blue.text
                        : color === 'neutral'
                          ? status.grey.text
                          : s.text.primary,
      textAlign: align,
      ...(Platform.OS === 'android' ? {includeFontPadding: false} : null),
    }),
    [spec, numeric, color, align, s],
  );
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale}
      allowFontScaling
      style={[resolved, style]}
      {...rest}>
      {children}
    </Text>
  );
};