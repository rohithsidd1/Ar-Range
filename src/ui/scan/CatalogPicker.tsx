import React from 'react';
import {Image, View} from 'react-native';

import type {Sku} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Card,
  EmptyState,
  Numeral,
  PhotoFrame,
  SectionHeader,
  Stack,
} from '../primitives';
import {Icon} from '../Icon';
import {SkuPhoto} from '../SkuPhoto';
import {T} from '../T';
import {hit} from '../../utils/search';
import {useStrings} from '../../i18n/useStrings';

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
 * The catalog behind the stock screens' search field — and the way a sheet
 * gets a second, third and fourth line.
 *
 * It used to vanish once the sheet had a line: `20 — Scanning` draws the field
 * over the lines and no catalog, so the picker returned null and the only way
 * to add another item was to go and find a scanner. That is right for a
 * scanning frame and wrong for a sheet being built — with the catalog gone the
 * screen offered no way to add anything except what the hardware happened to
 * read. So the list is ALWAYS there, and the search field above it is what
 * narrows it.
 *
 * Two rows of information earn their place in it:
 *
 *  - A `Catalog · N items` heading, symmetric with the `Lines` heading above.
 *    Two card lists stacked with no heading is a real ambiguity on a busy
 *    screen: which of these is on the sheet, and which is still to be added.
 *  - On an empty query the browse list stops after `browseLimit` and says how
 *    many are left. These are plain mapped rows, never a `FlatList` (below), so
 *    painting a 400-item catalog into the screen's own scroll view would cost
 *    frames on the one screen that is already running a camera. A typed query is
 *    the user's own narrowing and is never truncated.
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
  /** Rows drawn on an empty query before the "N more" line. */
  browseLimit?: number;
}> = ({skus, query, onPick, right, emptyText, browseLimit = 20}) => {
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeListStyles);
  const q = query.trim();

  const rows = (skus || [])
    .filter(s => hit(q, s.name, s.barcode, s.code))
    .map(s => ({id: s.id, sku: s, qty: right ? right(s) : 0}));

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="boxes"
         title={tr('noMatchItems')}
         body={emptyText || tr('tryAnother')}
      />
    );
  }

  const browsing = q === '' && rows.length > browseLimit;
  const shown = browsing ? rows.slice(0, browseLimit) : rows;

  return (
    <View>
      <SectionHeader
         title={tr('catalogWord')}
         meta={`${rows.length} ${tr(rows.length === 1 ? 'itemOne' : 'itemMany')}`}
        top={0}
      />
      <Stack gap="x3">
        {shown.map(item => (
          <SkuResultRow
            key={item.id}
            sku={item.sku}
            qty={item.qty}
            onPress={() => onPick(item.sku)}
          />
        ))}
      </Stack>
      {browsing ? (
        <View style={styles.more}>
          <Icon name="search" size={16} color={color.n600} />
           <T v="caption" color="secondary" numberOfLines={2}>
             {tr('moreToNarrow', {n: rows.length - browseLimit})}
          </T>
        </View>
      ) : null}
    </View>
  );
};

const makeListStyles = () => ({
  /** The `N more` line, centred under the rows it is counting. */
  more: {
    alignItems: 'center' as const,
    flexDirection: 'row' as const,
    gap: space.x2,
    paddingTop: space.x2,
  },
});

/**
 * One catalog result: photo, name over barcode, units and the chevron.
 *
 * Round 3 #12: a single padding layer — the row lays out inline in the
 * Card instead of nesting a padded `Row` inside a padded `Card` (which
 * stacked 16 + 16 horizontal and 16 + 12 vertical). The placeholder is the
 * 48 package frame, not a letter square.
 *
 * The chevron is drawn HERE, not left to `Card`. `Card` draws its chevron as a
 * sibling of the padded body, so it sits on the card's border with no trailing
 * inset at all while the photo is 16 in from the left — the row read as if it
 * were about to fall off the right edge. Inside the body it takes the same 16
 * as everything else, and the 12 that separated it from the text is the row's
 * own gap, so the rhythm is unchanged.
 *
 * The `Numeral` is the row's TRAILING element, not a child of the title line.
 * It is a two-line column (16/22 over 13/18), so nesting it in the title line
 * made that line 40 tall and the barcode fell to the bottom of it: the name
 * and its subheading sat ~19 apart while the number and `units` — the same two
 * type sizes — sat 5. The column is now the text block's own, so heading and
 * subheading are `space.x1` apart, exactly as the numeral's two lines are, and
 * the numeral rides the row's centre line as the frames draw it ("trailing:
 * qty + chevron, right-aligned, centred on the block").
 */
const SkuResultRow: React.FC<{sku: Sku; qty: number; onPress: () => void}> = ({
  sku,
  qty,
  onPress,
}) => {
  const styles = useThemedStyles(makeRowStyles);
  const tr = useStrings();
  return (
    <Card gapless onPress={onPress}>
      <View style={styles.row}>
        {sku.imagePath ? <SkuPhoto sku={sku} size={48} /> : <PhotoFrame size={48} />}
        <View style={styles.text}>
           <T v="h3" numberOfLines={2}>
            {sku.name}
          </T>
          <T v="caption" color="secondary" numberOfLines={1}>
            {sku.barcode}
          </T>
        </View>
         <Numeral value={qty} unit={tr('units')} />
      </View>
    </Card>
  );
};

const makeRowStyles = () => ({
  /** One 12-gapped row, no outer padding — the Card owns the inset. */
  row: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  /**
   * The two-line text block. `space.x1` — 4 — is the whole of the gap between
   * the name and the barcode, the same distance the numeral keeps between its
   * number and `units`.
   */
  text: {flex: 1, minWidth: 0, gap: space.x1},
});
