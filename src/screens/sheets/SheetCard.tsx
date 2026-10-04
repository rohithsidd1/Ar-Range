import React from 'react';
import {View} from 'react-native';

import {Icon} from '../../ui/Icon';
import {Card, Pill, PillRow, Stack} from '../../ui/primitives';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space, type PillTone} from '../../theme/tokens';
import {T} from '../../ui/T';
import type {Sheet} from '../../store/types';
import {statusTone, statusWord} from '../home/data';
import {sheetsStrings as s} from './strings';

/**
 * SHEETS BOARD — the card anatomy the `22 — All` frame draws: one bordered
 * card per sheet, number + caption left, units + chevron right, direction and
 * status tags bottom-left.
 */

export const SheetListCard = ({
  sheet,
  status,
  number,
  caption,
  units,
  go,
  problem,
  stale,
}: {
  sheet: 'in' | 'out';
  status: Sheet['status'];
  number: string;
  caption: string;
  units: number;
  go: () => void;
  problem?: boolean;
  stale?: boolean;
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card gapless onPress={go}>
      <View style={styles.row}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {number}
          </T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {caption}
          </T>
          <PillRow
            items={[
              {text: sheet === 'out' ? 'OUT' : 'IN', tone: sheet === 'out' ? 'out' : 'in'},
              {text: statusWord(status), tone: statusTone(status)},
              ...(problem ? [{text: s.problemTag, tone: 'bad' as const}] : []),
              ...(stale ? [{text: s.staleTag, tone: 'warn' as const}] : []),
            ]}
          />
        </View>
        <View style={styles.side}>
          <View style={styles.units}>
            <T v="amount" numeric>
              {units.toLocaleString('en-IN')}
            </T>
            <T v="caption" color="secondary">
              {s.units}
            </T>
          </View>
          <Icon name="chevron-right" size={20} color={color.n600} />
        </View>
      </View>
    </Card>
  );
};

/** Free pickers strip — label, one disc per picker, then the FREE tag. */
export const FreePickersCard = ({
  names,
  tone,
}: {
  names: Array<{key: string; initial: string; free: boolean; sheet: string}>;
  tone: PillTone;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Card>
      <View style={styles.pickerRow}>
        <View style={styles.main}>
          <T v="h3" numberOfLines={1}>
            {s.freePickers}
          </T>
        </View>
        <Stack gap="x2" direction="row">
          {names.map(n => (
            <InitialDisc key={n.key} initial={n.initial} free={n.free} />
          ))}
          <Pill text={s.freeTag} tone={tone} />
        </Stack>
      </View>
    </Card>
  );
};

const InitialDisc = ({initial, free}: {initial: string; free: boolean}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.initial, free ? styles.initialFree : styles.initialBusy]}>
      <T v="code" align="center" numberOfLines={1}>
        {initial}
      </T>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  main: {flex: 1, minWidth: 0},
  side: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  units: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 4},
  tags: {paddingTop: space.x2, flexWrap: 'wrap' as const},
  pickerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  initial: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  initialFree: {backgroundColor: color.tint.green},
  initialBusy: {backgroundColor: color.n200},
});