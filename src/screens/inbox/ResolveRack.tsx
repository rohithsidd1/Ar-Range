import React from 'react';
import {View} from 'react-native';

import type {Rack} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon} from '../../ui/Icon';
import {Card, Stack} from '../../ui/primitives';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';

/** One candidate rack, with the number that decides whether it can take it. */
export type RackCandidate = {
  rack: Rack;
  /** Units this rack can still give, on an outward sheet. */
  available: number;
  /** Units it holds, on an inward sheet. */
  onHand: number;
};

/**
 * `CHANGE RACK` needs a rack chosen before it can mean anything, so the
 * candidates sit under the four resolutions — each with the fill dot, the
 * code over the one number that decides it, and the check on the pick. The
 * choice is made here and read by the confirm, so the resolve button never
 * fires on a rack nobody picked.
 *
 * The caption always carries its unit: it used to print the bare on-hand
 * figure on inward sheets ("42" with no word), while outward racks read
 * "N units" — the same number in two dialects on one list.
 */
export const RackChooser = ({
  candidates,
  selected,
  isOut,
  onPick,
}: {
  candidates: RackCandidate[];
  selected: string | null;
  isOut: boolean;
  onPick: (id: string | null) => void;
}) => {
  const t = useStrings();
  const {color} = useTheme();
  if (candidates.length === 0) {return null;}
  return (
    <Stack gap="x2">
      {candidates.map(({rack, available, onHand}) => {
        const on = rack.id === selected;
        const caption = isOut
          ? `${available.toLocaleString('en-IN')} ${t('units')}`
          : `${onHand.toLocaleString('en-IN')} ${t('units')}`;
        return (
          <Card
            key={rack.id}
            gapless
            emphasis={on ? 'in' : 'none'}
            onPress={() => onPick(on ? null : rack.id)}>
            <View style={row}>
              <View
                style={[
                  dot,
                  {backgroundColor: color.fill[colorNameOf(rack.fillLevel)]},
                ]}
              />
              <View style={grow}>
                 <T v="h3" numberOfLines={2}>
                  {rack.code}
                </T>
                 <T v="caption" color="secondary" numberOfLines={1}>
                  {caption}
                </T>
              </View>
              {on ? <Icon name="check" size={20} color={color.ink} /> : null}
            </View>
          </Card>
        );
      })}
    </Stack>
  );
};

/**
 * The store hands back a colour name, not a level, and the dot wants the
 * palette token that name maps to.
 */
const colorNameOf = (level: number) => (level >= 4 ? 'red' : level >= 2 ? 'orange' : 'green');

const row = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: space.x3,
  paddingVertical: space.x3,
};
const dot = {width: 8, height: 8, borderRadius: 4};
const grow = {flex: 1, minWidth: 0};
