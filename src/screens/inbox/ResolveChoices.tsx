import React from 'react';
import {Pressable, View} from 'react-native';

import {pressedStyle} from '../../platform';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon, type IconName} from '../../ui/Icon';
import {T} from '../../ui/T';

/**
 * One resolution: glyph, word, consequence — `24 — Resolve`'s three-part pill.
 *
 * The selected one is ink with a white glyph and a white consequence; the
 * others are white with a hairline ring. Colour alone never decides — every
 * row has a word, and the highlight is repeated as the bar's CTA.
 */
export const ChoiceRow = ({
  word,
  icon,
  consequence,
  on,
  disabled,
  onPress,
}: {
  word: string;
  icon: IconName;
  consequence: string;
  on: boolean;
  disabled: boolean;
  onPress: () => void;
}) => {
  const {color} = useTheme();
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={word}
      accessibilityState={{disabled}}
      // The dim is the platform's, not a literal here: `pressedStyle` is a
      // no-op on Android, where the ripple is the whole answer.
      style={state => [
        row,
        on
          ? {backgroundColor: color.ink, borderColor: color.ink}
          : {backgroundColor: color.paper, borderColor: color.divider},
        pressedStyle('pill')(state),
      ]}>
      <Icon name={icon} size={22} color={on ? color.paper : color.ink} />
       <T v="btn" color={on ? 'inverse' : 'primary'} numberOfLines={2}>
        {word}
      </T>
      <View style={grow} />
       <T v="caption" color={on ? 'inverse' : 'secondary'} numberOfLines={2}>
        {consequence}
      </T>
    </Pressable>
  );
};

const row = {
  minHeight: 56,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x3,
  paddingHorizontal: space.x4,
  borderRadius: 999,
  borderWidth: 1,
};
const grow = {flex: 1, minWidth: 0};
