import React from 'react';
import {Pressable, View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {RackTag} from '../../ui/primitives';
import {pressedStyle} from '../../platform';
import type {Rack} from '../../store/types';

/**
 * THE RACK MULTI-SELECT of `15 — New item`, `14 — Item detail` and
 * `24 — Approve`: one chip per rack, sorted by code, each chip carrying the
 * rack's fill gauge so the choice reads as a place, not just a code.
 *
 * Tapping a chip toggles it; selection is the caller's state, so the same
 * component backs a required form field and a reviewer's approval.
 */
export const RackMultiSelect = ({
  racks,
  selected,
  onToggle,
}: {
  racks: Rack[];
  selected: string[];
  onToggle: (rackId: string) => void;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const sorted = [...racks].sort((a, b) => a.code.localeCompare(b.code));
  return (
    <View style={styles.row}>
      {sorted.map(r => {
        const on = selected.includes(r.id);
        return (
          <Pressable
            key={r.id}
            onPress={() => onToggle(r.id)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityState={{selected: on}}
            style={state => [
              styles.chip,
              {borderColor: on ? color.ink : color.divider},
              on && styles.chipOn,
              pressedStyle('pill')(state),
            ]}>
            <RackTag code={r.code} level={r.fillLevel} />
          </Pressable>
        );
      })}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: space.x2,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: space.x1,
    paddingVertical: 2,
  },
  chipOn: {backgroundColor: color.tint.blue},
});
