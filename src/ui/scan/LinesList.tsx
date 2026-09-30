import React from 'react';
import {Pressable, Text, View} from 'react-native';

import type {SheetLine} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {Kicker} from '../primitives';

export const LinesList: React.FC<{
  lines: SheetLine[];
  onRemove: (lineId: string, name: string) => void;
  busyLineId?: string | null;
}> = ({lines, onRemove, busyLineId}) => {
  const styles = useThemedStyles(makeStyles);
  if (lines.length === 0) {
    return null;
  }
  return (
    <>
      <Kicker pad>Lines on this sheet</Kicker>
      {lines.map(l => (
        <View key={l.id} style={styles.line}>
          <View style={styles.lineMain}>
            <Text style={styles.lineName} numberOfLines={1}>
              {l.skuName}
            </Text>
            <Text style={styles.lineSub}>
              {l.barcode} ·{' '}
              {l.packMode && l.boxCount
                ? `${l.boxCount} ${l.boxCount === 1 ? 'box' : 'boxes'} × ${l.packQty}`
                : `${l.qtyUnits} units`}
            </Text>
          </View>
          <View style={styles.lineRight}>
            <Text style={styles.lineQty}>{l.qtyUnits}</Text>
            <Text style={styles.lineRack}>→ {l.rackCode}</Text>
          </View>
          <Pressable
            onPress={busyLineId ? undefined : () => onRemove(l.id, l.skuName)}
            disabled={!!busyLineId}
            hitSlop={8}
            style={styles.remove}>
            <Text style={styles.removeTxt}>
              {busyLineId === l.id ? '…' : 'REMOVE'}
            </Text>
          </Pressable>
        </View>
      ))}
    </>
  );
};

const makeStyles = (color: Colors) => ({
  line: {
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
  },
  lineMain: {flex: 1, minWidth: 0},
  lineName: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  lineSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  lineRight: {alignItems: 'flex-end' as const},
  lineQty: {
    fontFamily: font.extraBold,
    fontSize: 18,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  lineRack: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  remove: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 8,
  },
  removeTxt: {
    fontFamily: font.extraBold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: color.accent700,
  },
});
