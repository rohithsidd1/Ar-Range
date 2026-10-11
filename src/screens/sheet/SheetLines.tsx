import React from 'react';
import {View} from 'react-native';

import type {Sheet, Sku} from '../../store/types';
import {useThemedStyles} from '../../theme';
import {space, type PillTone} from '../../theme/tokens';
import {Card, Pill, RackTag, Stack} from '../../ui/primitives';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {T} from '../../ui/T';
import {useStrings} from '../../i18n/useStrings';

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
  deskNote,
}: {
  line: Line;
  sheet: Sheet;
  skuByCode: (code: string) => Sku | undefined;
  deskNote?: string | null;
}) => {
  const t = useStrings();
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
       ? `${t('sheetCounted')} ${line.pickedQty}`
      : null;
   const moved = movedTo != null ? `${t('sheetMovedTo')} #${movedTo}` : null;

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
           <T v="caption" color="secondary" numberOfLines={2}>
            {counted ?? moved ?? line.barcode}
          </T>
          <Stack gap="x2" direction="row" style={styles.tags}>
            <RackTag code={line.rackCode} />
             <Pill text={t(STATUS_KEY[line.status] ?? 'sheetLinePending')} tone={STATUS_TONE[line.status]} />
          </Stack>
          {deskNote ? (
            <T v="caption" color="secondary" numberOfLines={2}>
              {deskNote}
            </T>
          ) : null}
        </View>
        <View style={styles.side}>
          <View style={styles.qty}>
            <T v="amount" numeric>
              {line.qtyUnits.toLocaleString('en-IN')}
            </T>
            <T v="caption" color="secondary">
               {t('units')}
            </T>
          </View>
        </View>
      </View>
    </Card>
  );
};

/** `23 — In progress`: pending, done, problem, cancelled. */
const STATUS_KEY: Record<string, string> = {
  pending: 'sheetLinePending',
  done: 'sheetLineDone',
  escalated: 'sheetLineProblem',
  cancelled: 'sheetLineCancelled',
  backlogged: 'sheetLineBacklogged',
};

const STATUS_TONE: Record<string, PillTone> = {
  pending: 'neutral',
  done: 'ok',
  escalated: 'bad',
  cancelled: 'neutral',
  backlogged: 'warn',
};

const makeStyles = () => ({
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  middle: {flex: 1, minWidth: 0},
  side: {flexShrink: 0},
  qty: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 4},
  tags: {paddingTop: space.x2},
});
