import React from 'react';
import {View} from 'react-native';

import type {Sheet, Sku} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space, type PillTone} from '../../theme/tokens';
import {Card, Pill, Stack} from '../../ui/primitives';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {T} from '../../ui/T';
import {detailStrings as s} from './strings';

type Line = Sheet['lines'][number];

/**
 * One sheet line, matched to the `23 — *` frames: a 48 px photo frame, the
 * name over the barcode, the quantity and chevron on the right, and the
 * rack pill plus status tag underneath.
 */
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
  // Picked differs from asked: the frame reads `Counted 18`, not a second
  // quantity line.
  const counted =
    line.status === 'done' && line.pickedQty != null && line.pickedQty !== line.qtyUnits
      ? `${s.counted} ${line.pickedQty}`
      : null;
  const moved = movedTo != null ? `${s.movedTo} #${movedTo}` : null;

  return (
    <Card gapless>
      <View style={styles.row}>
        {sku ? (
          <SkuPhoto sku={sku} size={48} />
        ) : (
          <SkuThumb uri={null} name={line.skuName} size={48} />
        )}
        <View style={styles.middle}>
          <T v="h3" numberOfLines={2}>
            {line.skuName}
          </T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {counted ?? moved ?? line.barcode}
          </T>
          <Stack gap="x2" direction="row" style={styles.tags}>
            <RackPill code={line.rackCode} />
            <Pill text={STATUS_WORD[line.status] ?? 'Pending'} tone={STATUS_TONE[line.status]} />
          </Stack>
        </View>
        <View style={styles.side}>
          <View style={styles.qty}>
            <T v="amount" numeric>
              {line.qtyUnits.toLocaleString('en-IN')}
            </T>
            <T v="caption" color="secondary">
              {s.units}
            </T>
          </View>
        </View>
      </View>
    </Card>
  );
};

/** The outlined rack pill, as the frames draw it on a line. */
const RackPill = ({code}: {code: string}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.rack}>
      <T v="code" numberOfLines={1}>
        {code}
      </T>
    </View>
  );
};

/** `23 — In progress`: pending, done, problem, cancelled. */
const STATUS_WORD: Record<string, string> = {
  pending: s.linePending,
  done: s.lineDone,
  escalated: s.lineProblem,
  cancelled: s.lineCancelled,
};

const STATUS_TONE: Record<string, PillTone> = {
  pending: 'neutral',
  done: 'ok',
  escalated: 'bad',
  cancelled: 'neutral',
};

const makeStyles = (color: Colors) => ({
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  middle: {flex: 1, minWidth: 0},
  side: {flexShrink: 0},
  qty: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 4},
  tags: {paddingTop: space.x2},
  rack: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: color.ink,
    backgroundColor: color.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});