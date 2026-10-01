import React from 'react';
import {StyleSheet, View} from 'react-native';

import type {Sheet, Sku} from '../../store/types';
import {space} from '../../theme/tokens';
import {Pill, Row, Stack} from '../../ui/primitives';
import {SkuPhoto} from '../../ui/SkuPhoto';
import {SkuThumb} from '../../ui/scan/CatalogPicker';
import {T} from '../../ui/T';

type Line = Sheet['lines'][number];

/** One sheet line: #pos + thumb + name + qty + rack + status Pill. */
export const SheetLineRow = ({
  line,
  sheet,
  skuByCode,
}: {
  line: Line;
  sheet: Sheet;
  skuByCode: (code: string) => Sku | undefined;
}) => {
  const posOf = (lineId: string | null): number | null => {
    if (!lineId) return null;
    const found = sheet.lines.find(l => l.id === lineId);
    return found ? found.position : null;
  };
  const movedTo = posOf(line.replacedByLineId);
  const sku = skuByCode(line.skuCode);

  return (
    <View style={styles.wrap}>
      <Row
        leading={
          <View style={styles.lead}>
            <T v="caption" color="secondary" numeric>
              {`#${line.position}`}
            </T>
            {sku ? (
              <SkuPhoto sku={sku} size={40} />
            ) : (
              <SkuThumb uri={null} name={line.skuName} size={40} />
            )}
          </View>
        }
        title={line.skuName}
        sub={[
          line.packMode && line.boxCount
            ? `${line.boxCount} × ${line.packQty} = ${line.qtyUnits}`
            : `${line.qtyUnits} units`,
          line.status === 'done' &&
          line.pickedQty != null &&
          line.pickedQty !== line.qtyUnits
            ? `picked ${line.pickedQty} of ${line.qtyUnits}`
            : null,
          movedTo != null ? `→ moved to #${movedTo}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        trailing={
          <Stack gap="x2" style={styles.trailing}>
            <T v="h3" numeric>
              {`→ ${line.rackCode}`}
            </T>
            <Pill
              text={
                line.status === 'pending'
                  ? 'Pending'
                  : line.status === 'done'
                    ? `✓ ${line.pickedQty ?? line.qtyUnits}`
                    : line.status === 'escalated'
                      ? '! problem'
                      : 'cancelled'
              }
              tone={
                line.status === 'done'
                  ? 'ok'
                  : line.status === 'escalated'
                    ? 'bad'
                    : line.status === 'cancelled'
                      ? 'bad'
                      : 'neutral'
              }
            />
          </Stack>
        }
      />
    </View>
  );
};

export const SheetLinesEmpty = ({count}: {count: number}) => {
  if (count !== 0) return null;
  return (
    <T v="body" color="secondary">
      No lines yet.
    </T>
  );
};

const styles = StyleSheet.create({
  wrap: {marginBottom: space.x3},
  lead: {flexDirection: 'row', alignItems: 'center', gap: space.x2},
  trailing: {alignItems: 'flex-end'},
});