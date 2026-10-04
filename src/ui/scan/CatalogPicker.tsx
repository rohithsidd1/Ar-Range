import React from 'react';
import {Image, View} from 'react-native';

import type {Sku} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {space} from '../../theme/tokens';
import {Card, EmptyState, Numeral, PhotoFrame, Stack} from '../primitives';
import {SkuPhoto} from '../SkuPhoto';
import {T} from '../T';
import {hit} from '../../utils/search';

/**
 * Square item thumb. Kept for the surfaces that have no photo yet — a line
 * whose sku was deleted, the picker screens — while the staff flows use
 * `<SkuPhoto>` with a real sku.
 */
export const SkuThumb: React.FC<{
  uri: string | null;
  name: string;
  size: number;
}> = ({uri, name, size}) => {
  const {color} = useTheme();
  const letter = (name[0] || '?').toUpperCase();
  if (uri) {
    return (
      <Image
        source={{uri}}
        style={{width: size, height: size, backgroundColor: color.n200}}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        backgroundColor: color.n200,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <T v={size >= 64 ? 'h1' : 'h3'} color="secondary">
        {letter}
      </T>
    </View>
  );
};

/**
 * The catalog results behind the stock screens' search field.
 *
 * With a query the results are the filter, as always. With an empty query
 * the full catalog lists — but only while the lines list is empty: `20 —
 * Scanning` draws the field over the lines and no catalog, so a screen with
 * lines keeps that frame and a screen with none offers the whole catalog to
 * start from. When the session holds no skus at all the empty state draws
 * instead of blank.
 *
 * Plain mapped rows, never a `FlatList`: this picker renders inside the
 * stock screens' `ScrollView` body, and a virtualised list inside a plain
 * scroll view is a red box (`VirtualizedLists should never be nested`).
 * One list owns the scroll — the screen's — and these rows are its content,
 * exactly like the `LinesList` cards above them.
 */
export const CatalogPicker: React.FC<{
  /** Catalog rows. Ignored when `lines` is given. */
  skus?: Sku[];
  query: string;
  onPick: (sku: Sku) => void;
  /** Units shown trailing on a sku row. */
  right?: (sku: Sku) => number;
  emptyText?: string;
  /** True while the screen's lines list is empty (no lines to show instead). */
  linesEmpty?: boolean;
}> = ({skus, query, onPick, right, emptyText, linesEmpty = true}) => {
  const q = query.trim();

  const rows = (skus || [])
    .filter(s => hit(q, s.name, s.barcode, s.code))
    .map(s => ({id: s.id, sku: s, qty: right ? right(s) : 0}));

  if (!q && !linesEmpty) {
    return null;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="boxes"
        title="No items match"
        body={emptyText || 'Try another name or barcode.'}
      />
    );
  }

  return (
    <Stack gap="x3">
      {rows.map(item => (
        <SkuResultRow
          key={item.id}
          sku={item.sku}
          qty={item.qty}
          onPress={() => onPick(item.sku)}
        />
      ))}
    </Stack>
  );
};

/**
 * One catalog result: photo, name over barcode, units and the chevron.
 *
 * Round 3 #12: a single padding layer — the row lays out inline in the
 * Card instead of nesting a padded `Row` inside a padded `Card` (which
 * stacked 16 + 16 horizontal and 16 + 12 vertical). The numeral sits on the
 * title line; the placeholder is the 48 package frame, not a letter square.
 */
const SkuResultRow: React.FC<{sku: Sku; qty: number; onPress: () => void}> = ({
  sku,
  qty,
  onPress,
}) => {
  const styles = useThemedStyles(makeRowStyles);
  return (
    <Card gapless onPress={onPress}>
      <View style={styles.row}>
        {sku.imagePath ? <SkuPhoto sku={sku} size={48} /> : <PhotoFrame size={48} />}
        <View style={styles.text}>
          <View style={styles.titleLine}>
            <T v="h3" numberOfLines={1} style={styles.title}>
              {sku.name}
            </T>
            <Numeral value={qty} unit="units" />
          </View>
          <T v="caption" color="secondary" numberOfLines={1}>
            {sku.barcode}
          </T>
        </View>
      </View>
    </Card>
  );
};

const makeRowStyles = () => ({
  /** One 12-gapped row, no outer padding — the Card owns the inset. */
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  text: {flex: 1, minWidth: 0},
  /** Name and numeral share the title line; the barcode sits under it. */
  titleLine: {flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: space.x2},
  title: {flex: 1, minWidth: 0},
});
