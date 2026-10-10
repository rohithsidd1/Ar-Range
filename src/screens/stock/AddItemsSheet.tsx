import React from 'react';
import {View} from 'react-native';

import type {Sku} from '../../store/types';
import {space} from '../../theme/tokens';
import {T} from '../../ui/T';
import {BottomSheet, SearchField} from '../../ui/primitives';
import {CatalogPicker} from '../../ui/scan/CatalogPicker';
import {tapLight} from '../../platform';
import {useStrings} from '../../i18n/useStrings';

/**
 * THE CATALOG, AS A SHEET — where `Add another item` goes.
 *
 * The lines live on the screen and the catalog lives here, and the reason is
 * the one that made them a bad pair in one scroll: a line card's tap REMOVES
 * that line, a catalog card's tap ADDS one, and the two cards are identical.
 * Stacked, the same gesture did opposite things one row apart. So the screen
 * keeps the lines and this sheet keeps the catalog, and this row is the only
 * door between them.
 *
 * A sheet rather than an inline panel because it is a mode, not content: it
 * has its own search field with its own query, so opening it never disturbs
 * what the screen's search was doing, and dismissing it leaves the screen
 * exactly as it was — mid-scroll, same query, keyboard away. Inline, all three
 * of those would have been wrong.
 *
 * It carries its own header row for the same reason it carries its own search:
 * the item being added is named at the top, so the list below is always read as
 * "more lines", never as "the lines you already have".
 */
export const AddItemsSheet = ({
  visible,
  onClose,
  skus,
  onPick,
  right,
  query,
  onQuery,
  /** Lines already on the sheet — the header says what this adds to. */
  lineCount,
  lineUnits,
}: {
  visible: boolean;
  onClose: () => void;
  skus: Sku[];
  onPick: (sku: Sku) => void;
  /** Units shown trailing on a sku row — what the item holds, per direction. */
  right: (sku: Sku) => number;
  /**
   * THE SCREEN'S OWN QUERY, handed down — not a second one.
   *
   * The search field under the plate is a frame element (`20 — Scanning`), so it
   * stays, but the list it used to filter has moved in here. Two fields over two
   * queries would be two searches with two answers; one field over one query is
   * one search whose results are somewhere better. Typing in either one filters
   * the same list.
   */
  query: string;
  onQuery: (q: string) => void;
  lineCount: number;
  lineUnits: number;
}) => {
  const t = useStrings();
  return (
    <BottomSheet
      visible={visible}
       title={t('stockAddItemsTitle')}
      onClose={onClose}
      detents={['content', 'full']}>
      {/*
        What this sheet is adding TO. `20 — Scanning` counts up as it goes; a
        sheet with three lines on it needs the user to know the list below is a
        fourth, not a replacement for the other three.
      */}
      {lineCount > 0 ? (
        <View style={styles.onSheet}>
           <T v="caption" color="secondary" numberOfLines={2}>
             {t('stockOntoSheetFmt', {meta: t(lineCount === 1 ? 'stockLinesMetaOneFmt' : 'stockLinesMetaFmt', {n: lineCount, units: lineUnits.toLocaleString('en-IN')})})}
          </T>
        </View>
      ) : null}

      <View style={styles.search}>
        <SearchField
          value={query}
          onChange={onQuery}
           placeholder={t('stockSearch')}
          autoFocus
        />
      </View>

      <CatalogPicker
        skus={skus}
        query={query}
        right={right}
         emptyText={t('stockSearch')}
        onPick={sku => {
          tapLight();
          onPick(sku);
        }}
      />
    </BottomSheet>
  );
};

const styles = {
  /** `Onto 3 lines, 170 units` — a quiet line under the sheet's title. */
  onSheet: {paddingBottom: space.x2},
  /** The sheet's own search, clear of the title row and the list. */
  search: {paddingBottom: space.x3},
};
