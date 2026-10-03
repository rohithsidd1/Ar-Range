import React from 'react';
import {View} from 'react-native';

import type {SheetLine, Sku} from '../../store/types';
import {space} from '../../theme/tokens';
import {Card, Pill, RackTag, SectionHeader, Stack} from '../primitives';
import {SkuPhoto} from '../SkuPhoto';
import {SkuThumb} from './CatalogPicker';
import {T} from '../T';

/**
 * The lines list on the stock screens — `20 — Scanning`, `21 — Close draft`
 * (`design/renders/step8/`).
 *
 * One card per line, the anatomy those frames measure: a 48 photo frame, the
 * name over its barcode, then the rack pill; on the right the quantity with
 * its unit, and the chevron `Card` draws for a pressable. `21 — Close draft`
 * adds the amber `Reserved` tag beside the rack pill, so the tag is a prop
 * rather than a second layout.
 */
export const LinesList: React.FC<{
  lines: SheetLine[];
  /** `3 lines, 170 units` — the section meta the frames put right-aligned. */
  meta: string;
  title?: string;
  skuByCode?: (code: string) => Sku | undefined;
  /** `21 — Close draft` tags every outward line `Reserved`. */
  reserved?: boolean;
  onPressLine?: (line: SheetLine) => void;
}> = ({lines, meta, title = 'Lines', skuByCode, reserved, onPressLine}) => {
  if (lines.length === 0) return null;
  return (
    <View>
      <SectionHeader title={title} meta={meta} />
      <Stack gap="x3">
        {lines.map(line => (
          <LineCard
            key={line.id}
            line={line}
            sku={skuByCode?.(line.skuCode)}
            reserved={reserved}
            onPress={onPressLine ? () => onPressLine(line) : undefined}
          />
        ))}
      </Stack>
    </View>
  );
};

/**
 * One line card. Also the card the catalog search results use, so the two
 * lists on the stock screens cannot drift apart.
 */
export const LineCard: React.FC<{
  line: SheetLine;
  sku?: Sku;
  reserved?: boolean;
  onPress?: () => void;
}> = ({line, sku, reserved, onPress}) => (
  <Card gapless onPress={onPress}>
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
          {line.barcode}
        </T>
        <Stack gap="x2" direction="row" style={styles.tags}>
          <RackTag code={line.rackCode} />
          {reserved ? <Pill text="Reserved" tone="warn" /> : null}
        </Stack>
      </View>
      <View style={styles.qty}>
        <T v="amount" numeric>
          {line.qtyUnits.toLocaleString('en-IN')}
        </T>
        <T v="caption" color="secondary">
          units
        </T>
      </View>
    </View>
  </Card>
);

const styles = {
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
  },
  middle: {flex: 1, minWidth: 0},
  qty: {
    flexShrink: 0,
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    gap: 4,
  },
  tags: {paddingTop: space.x2},
};
