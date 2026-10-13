import React from 'react';
import {Pressable, View} from 'react-native';

import {pressedStyle} from '../../platform';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon, type IconName} from '../../ui/Icon';
import {T} from '../../ui/T';

/**
 * One resolution: glyph, word, consequence, and the info disc — `24 —
 * Resolve`'s pill.
 *
 * Two lines, not one row of three: the frame's single row only fits the
 * frame's own short English copy ("Takes 3 from A-01"). Real consequences
 * carry item names and counts ("Picker brings 10 Sunflower oil to the desk.
 * Nothing is shelved."), which never fit beside the word — in any language
 * they truncated to an ellipsis, cutting the very sentence that says what
 * the button does. So the glyph and the word lead on the first line and the
 * consequence gets the width below it, up to three lines: nothing this
 * screen says is ever shortened.
 *
 * The (i) disc opens what the button will do, in full sentences, without
 * doing it. It stays live even on a disabled row — a row that cannot run
 * still has to answer why. The two pressables sit side by side, never
 * nested, so a tap can never fire both.
 *
 * A disabled row dims: it used to look exactly like a live one while
 * refusing the tap, so "Change rack" read as broken when no rack could take
 * the line. Colour alone still never decides — every row has a word, and the
 * highlight is repeated as the bar's CTA.
 */
export const ChoiceRow = ({
  word,
  icon,
  consequence,
  on,
  disabled,
  onPress,
  infoLabel,
  onInfo,
}: {
  word: string;
  icon: IconName;
  consequence: string;
  on: boolean;
  disabled: boolean;
  onPress: () => void;
  /** Accessibility name for the (i) disc, e.g. "About Accept 3". */
  infoLabel: string;
  /** Opens the full "what happens" sheet. Never runs the action. */
  onInfo: () => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={[
        styles.row,
        on
          ? {backgroundColor: color.ink, borderColor: color.ink}
          : {backgroundColor: color.paper, borderColor: color.divider},
        disabled && styles.disabled,
      ]}>
      <Pressable
        onPress={disabled ? undefined : onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={word}
        accessibilityState={{disabled}}
        // The dim is the platform's, not a literal here: `pressedStyle` is a
        // no-op on Android, where the ripple is the whole answer.
        style={state => [styles.action, pressedStyle('pill')(state)]}>
        <View style={styles.main}>
          <Icon name={icon} size={22} color={on ? color.onInk : color.ink} />
          <T v="btn" color={on ? 'inverse' : 'primary'} numberOfLines={2} style={styles.word}>
            {word}
          </T>
        </View>
        <T v="caption" color={on ? 'inverse' : 'secondary'} numberOfLines={3} style={styles.consequence}>
          {consequence}
        </T>
      </Pressable>
      <Pressable
        onPress={onInfo}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={infoLabel}
        style={state => [
          styles.info,
          {borderColor: on ? color.onInk : color.divider},
          pressedStyle('icon')(state),
        ]}>
        <Icon name="info" size={20} color={on ? color.onInk : color.ink} />
      </Pressable>
    </View>
  );
};

const makeStyles = (_color: Colors) => ({
  row: {
    minHeight: 56,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    paddingLeft: space.x4,
    paddingRight: space.x2,
    paddingVertical: space.x2,
    borderRadius: 999,
    borderWidth: 1,
  },
  /** The tap target that runs the action: everything but the (i) disc. */
  action: {flex: 1, minWidth: 0, gap: space.x1, paddingVertical: space.x1},
  main: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
  },
  word: {flex: 1, minWidth: 0},
  /** Under the word, full width: the sentence is never squeezed beside it. */
  consequence: {paddingLeft: 22 + space.x2},
  /** The (i) disc: 40 bordered circle, centred against the rows. */
  info: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  disabled: {opacity: 0.55},
});
