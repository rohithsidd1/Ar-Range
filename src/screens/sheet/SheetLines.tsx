import React from 'react';
import {Text, View} from 'react-native';

import type {Sheet, Sku} from '../../store/types';
import {font, useThemedStyles, type Colors} from '../../theme';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {SkuPhoto} from '../../ui/SkuPhoto';

type Line = Sheet['lines'][number];

export const SheetLineRow = ({
  line,
  sheet,
  skuByCode,
}: {
  line: Line;
  sheet: Sheet;
  skuByCode: (code: string) => Sku | undefined;
}) => {
  const styles = useThemedStyles(makeStyles);

  const posOf = (lineId: string | null): number | null => {
    if (!lineId) return null;
    const found = sheet.lines.find(l => l.id === lineId);
    return found ? found.position : null;
  };

  const movedTo = posOf(line.replacedByLineId);
  const sku = skuByCode(line.skuCode);
  return (
    <View style={styles.line}>
      <Text style={styles.pos}>#{line.position}</Text>
      {sku ? (
        <SkuPhoto sku={sku} size={40} />
      ) : (
        <SkuThumb uri={null} name={line.skuName} size={40} />
      )}
      <View style={styles.lineMain}>
        <Text
          style={[
            styles.lineName,
            line.status === 'cancelled' && styles.lineCancelled,
          ]}>
          {line.skuName}
        </Text>
        <Text style={styles.lineSub}>
          {line.packMode && line.boxCount
            ? `${line.boxCount} × ${line.packQty} = ${line.qtyUnits}`
            : `${line.qtyUnits} units`}
        </Text>
        {line.status === 'done' &&
        line.pickedQty != null &&
        line.pickedQty !== line.qtyUnits ? (
          <Text style={styles.lineSub}>
            picked {line.pickedQty} of {line.qtyUnits}
          </Text>
        ) : null}
        {movedTo != null ? (
          <Text style={styles.lineSub}>→ moved to #{movedTo}</Text>
        ) : null}
      </View>
      <View style={styles.lineRight}>
        <Text style={styles.lineRack}>→ {line.rackCode}</Text>
        {line.status === 'pending' ? (
          <View style={styles.outlinePill}>
            <Text style={styles.outlinePillTxt}>PENDING</Text>
          </View>
        ) : line.status === 'done' ? (
          <Text style={styles.doneTxt}>
            ✓ {line.pickedQty ?? line.qtyUnits}
          </Text>
        ) : line.status === 'escalated' ? (
          <Text style={styles.problemTxt}>! problem</Text>
        ) : (
          <Text style={styles.cancelledTxt}>cancelled</Text>
        )}
      </View>
    </View>
  );
};

export const SheetLinesEmpty = ({count}: {count: number}) => {
  const styles = useThemedStyles(makeStyles);
  if (count !== 0) return null;
  return <Text style={styles.emptyLines}>No lines yet.</Text>;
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
  emptyLines: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 13,
    color: color.n700,
  },
  pos: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    width: 28,
    fontVariant: ['tabular-nums' as const],
  },
  lineMain: {flex: 1, minWidth: 0},
  lineName: {fontFamily: font.semibold, fontSize: 15, color: color.ink},
  lineCancelled: {
    textDecorationLine: 'line-through' as const,
    color: color.n600,
  },
  lineSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    fontVariant: ['tabular-nums' as const],
  },
  lineRight: {alignItems: 'flex-end' as const},
  lineRack: {
    fontFamily: font.extraBold,
    fontSize: 15,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  outlinePill: {
    borderWidth: 1,
    borderColor: color.divider,
    paddingVertical: 3,
    paddingHorizontal: 7,
    marginTop: 4,
  },
  outlinePillTxt: {
    fontFamily: font.extraBold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: color.ink,
  },
  doneTxt: {
    fontFamily: font.extraBold,
    fontSize: 14,
    color: color.fill.green,
    marginTop: 4,
    fontVariant: ['tabular-nums' as const],
  },
  problemTxt: {
    fontFamily: font.extraBold,
    fontSize: 13,
    color: color.accent,
    marginTop: 4,
  },
  cancelledTxt: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.8,
    color: color.n600,
    marginTop: 4,
  },
});
