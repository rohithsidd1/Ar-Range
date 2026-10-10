import React from 'react';
import {Pressable, View} from 'react-native';

import {useTheme} from '../../theme';
import {Icon} from '../Icon';
import {pressedStyle, rippleFor, tapLight} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/**
 * The torch disc on the finder plate — `20 — Scanning` / `21 — Rack tiles`
 * draw it 4 from the plate's top-right corner: a 48 hit holding a 40 disc
 * with a 45 % white ring and a 20 px flashlight glyph.
 *
 * The state is the caller's because the `torch` prop belongs to the `Camera`
 * it wraps, and nothing about it is an app decision — no store action, and
 * nothing that survives the screen.
 */
export const ScanTorchButton: React.FC<{
  lit: boolean;
  onToggle: () => void;
}> = ({lit, onToggle}) => {
  const {color} = useTheme();
  const tr = useStrings();
  return (
    <Pressable
      onPress={() => {
        onToggle();
        tapLight();
      }}
      hitSlop={4}
      accessibilityRole="button"
       accessibilityLabel={lit ? tr('torchOff') : tr('torchOn')}
      accessibilityState={{selected: lit}}
      android_ripple={rippleFor('pill', color.paper)}
      style={state => [hit, pressedStyle('icon')(state)]}>
      <View style={disc}>
        <Icon name="flashlight" size={20} color={color.paper} />
      </View>
    </Pressable>
  );
};

/** 48 hit, 4 from the plate's top-right corner. */
const hit = {
  position: 'absolute' as const,
  top: 4,
  right: 4,
  width: 48,
  height: 48,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

/** 40 disc, 1 px ring at 45 % white — the board's on-plate button. */
const disc = {
  width: 40,
  height: 40,
  borderRadius: 20,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.45)',
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: 'transparent' as const,
};
