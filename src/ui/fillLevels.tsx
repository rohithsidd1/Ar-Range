import React from 'react';
import {Pressable, View} from 'react-native';

import {pressFeedback} from '../platform/press';
import {tapLight} from '../platform/haptics';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space, type Scale} from '../theme/tokens';
import {Icon} from './Icon';
import {T} from './T';

/**
 * Fill-level options as full-width rows: gauge segments, the word, the `Now`
 * tag on the rack's current level, and the check on the pick.
 *
 * One component for the picker's `FillStep` and the manager's `Resolve`
 * panel, because the two drew the same decision two ways: the picker got
 * rows whose words wrap to two lines, the manager got five segments squeezed
 * into one 48-high strip where every non-English word truncated to an
 * ellipsis. Rows keep their full width at every language and scale, so the
 * words are never shortened.
 *
 * Presentational only: the caller owns `fill` and writes it in `onPick`.
 */
export const FillLevelRows: React.FC<{
  fill: number;
  /** The rack's current level, tagged `Now` — the reference, not a choice. */
  currentLevel: number;
  onPick: (level: number) => void;
  /** Picker rows stand taller with picker type; staff rows match staff rows. */
  scale?: Scale;
  /** The five words, resolved by the caller so this owns no copy. */
  words: string[];
  /** The `Now` tag's word, resolved by the caller. */
  nowWord: string;
}> = ({fill, currentLevel, onPick, scale = 'staff', words, nowWord}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const press = pressFeedback('pill', color.divider);
  const picker = scale === 'picker';
  return (
    <View style={styles.rows}>
      {[0, 1, 2, 3, 4].map(level => {
        const on = fill === level;
        const seg = levelColor(color, level);
        return (
          <Pressable
            key={level}
            onPress={() => {
              onPick(level);
              tapLight();
            }}
            accessibilityRole="button"
            accessibilityLabel={words[level]}
            accessibilityState={{selected: on}}
            android_ripple={press.android_ripple}
            style={s => [
              styles.row,
              picker ? styles.rowPicker : styles.rowStaff,
              on && {backgroundColor: color.ink, borderColor: color.ink},
              press.style(s),
            ]}>
            <Segments level={level} color={on ? color.onInk : seg} track={on ? color.n700 : color.n200} />
            <T
              v="h3"
              scale={scale}
              color={on ? 'inverse' : 'primary'}
              numberOfLines={2}
              style={styles.word}>
              {words[level]}
            </T>
            {level === currentLevel && !on ? (
              <T v="caption" scale={scale} color="secondary" numberOfLines={1}>
                {nowWord}
              </T>
            ) : null}
            {on ? <Icon name="check" size={20} color={color.onInk} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
};

const levelColor = (color: Colors, level: number): string =>
  level === 0
    ? color.n400
    : level === 1
      ? color.statusIcon.amber
      : level === 4
        ? color.statusText.red
        : color.statusText.green;

const Segments: React.FC<{level: number; color: string; track: string}> = ({level, color, track}) => {
  const filled = [0, 1, 3, 4, 5][level] ?? 0;
  return (
    <View style={segStyles.row}>
      {[0, 1, 2, 3, 4].map(i => (
        <View
          key={i}
          style={[
            segStyles.seg,
            {backgroundColor: i < filled ? color : track},
          ]}
        />
      ))}
    </View>
  );
};

const segStyles = {
  row: {flexDirection: 'row' as const, gap: 3},
  seg: {width: 12, height: 12, borderRadius: 3},
};

const makeStyles = (color: Colors) => ({
  rows: {gap: space.x2},
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    borderWidth: 1,
    borderColor: color.divider,
    borderRadius: 999,
    backgroundColor: color.paper,
    paddingHorizontal: space.x4,
    paddingVertical: space.x2,
  },
  /** The picker's rows stand 64 tall; the manager's match the staff rows. */
  rowPicker: {minHeight: 64},
  rowStaff: {minHeight: 60},
  word: {flex: 1},
});
