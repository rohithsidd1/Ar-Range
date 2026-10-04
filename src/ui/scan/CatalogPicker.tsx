import React from 'react';
import {Image, View} from 'react-native';

import type {Sku} from '../../store/types';
import {useTheme} from '../../theme';
import {Card, EmptyState, Numeral, Row, Stack} from '../primitives';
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

/** One catalog result: photo, name over barcode, units and the chevron. */
const SkuResultRow: React.FC<{sku: Sku; qty: number; onPress: () => void}> = ({
  sku,
  qty,
  onPress,
}) => (
  <Card gapless onPress={onPress}>
    <Row
      leading={<SkuPhoto sku={sku} size={48} />}
      title={sku.name}
      sub={sku.barcode}
      trailing={<Numeral value={qty} unit="units" />}
    />
  </Card>
);
