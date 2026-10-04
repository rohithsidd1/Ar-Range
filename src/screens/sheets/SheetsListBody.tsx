import React from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';

import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {refreshControlProps, scrollDefaults} from '../../platform';
import type {Sheet} from '../../store/types';
import {
  BottomSheet,
  BottomSheetAction,
  EmptyState,
  OfflineState,
  SectionHeader,
  Skeleton,
} from '../../ui/primitives';
import {CardFlow} from '../../ui/rail';
import {contentColumnStyle, useLayout} from '../../ui/responsive';
import {FreePickersCard} from './SheetCard';

/**
 * SHEETS BOARD — the list half of `22 — All`, split out of `SheetsScreen` so
 * that file stays inside the 300-line budget once the two wide arrangements
 * were added to it.
 *
 * Which of the four bodies is drawn is decided by the screen, which knows the
 * store's `busy` / `failed` / row count; everything below the decision is
 * presentation and is the same at every width. The one thing that is not the
 * same is the flow of the cards themselves: `CardFlow` keeps them in one
 * column everywhere except the 800 × 360 frame, where the export puts a second
 * column beside the first.
 */

export type PickerFace = {
  key: string;
  initial: string;
  free: boolean;
  sheet: string;
};

export type SheetsSection = {title: string; rows: Sheet[]};

export type SheetsBodyState = 'offline' | 'empty' | 'busy' | 'ready';

/** The board's filter chips, in frame order. */
export type BoardChip = 'all' | 'in' | 'out' | 'mine' | 'needs' | 'desk';

/** The opening chip the `filter` route param asks for, `all` for anything else. */
export const chipForParam = (
  filter: 'in' | 'out' | 'mine' | undefined,
): BoardChip => {
  if (filter === 'in' || filter === 'out' || filter === 'mine') return filter;
  return 'all';
};

export const SheetsListBody: React.FC<{
  state: SheetsBodyState;
  sections: SheetsSection[];
  pickerNames: PickerFace[];
  /** Copy for whichever of the two empty states applies. */
  empty: {title: string; body: string};
  offlineSynced: string;
  busy: boolean;
  onRetry: () => void;
  onRefresh: () => void;
  renderCard: (sh: Sheet) => React.ReactNode;
}> = ({
  state,
  sections,
  pickerNames,
  empty,
  offlineSynced,
  busy,
  onRetry,
  onRefresh,
  renderCard,
}) => {
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter, contentMax} = useLayout();


  if (state === 'offline') {
    return <OfflineState synced={offlineSynced} onRetry={onRetry} />;
  }
  if (state === 'empty') {
    return (
      <EmptyState icon="clipboard-list" title={empty.title} body={empty.body} />
    );
  }
  if (state === 'busy') {
    return (
      <View style={[styles.skeleton, {paddingHorizontal: gutter}]}>
        {[0, 1, 2].map(i => (
          <Skeleton key={i} h={106} />
        ))}
      </View>
    );
  }
  // Every loaded status is categorised (Done / Cancelled included, round 3
  // #9), so empty sections here means the filter — not the board — removed
  // everything: show the empty state instead of a bare picker strip.
  if (sections.length === 0) {
    return (
      <EmptyState icon="clipboard-list" title={empty.title} body={empty.body} />
    );
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      {...scrollDefaults}
      refreshControl={
        <RefreshControl
          {...refreshControlProps(color)}
          refreshing={busy}
          onRefresh={onRefresh}
        />
      }
      contentContainerStyle={[
        styles.body,
        contentColumnStyle(contentMax),
        {paddingHorizontal: gutter},
      ]}>
      {pickerNames.length > 0 ? (
        <View style={{paddingHorizontal: gutter}}>
          <FreePickersCard names={pickerNames} tone="ok" />
        </View>
      ) : null}
      {sections.map(sec => (
        <View key={sec.title} style={{paddingHorizontal: gutter}}>
          <SectionHeader title={sec.title} meta={`${sec.rows.length}`} />
          <CardFlow>
            {sec.rows.map(row => (
              <View key={row.id}>{renderCard(row)}</View>
            ))}
          </CardFlow>
        </View>
      ))}
    </ScrollView>
  );
};

/**
 * The header plus button's sheet — `22 — All`'s two ways of starting a sheet.
 * It lives with the rest of the board's furniture rather than in the screen,
 * which keeps the screen inside the 300-line budget it grew past when the two
 * wide arrangements were added.
 */
export const NewSheetSheet: React.FC<{
  visible: boolean;
  title: string;
  stockIn: string;
  stockOut: string;
  onClose: () => void;
  onStockIn: () => void;
  onStockOut: () => void;
}> = ({visible, title, stockIn, stockOut, onClose, onStockIn, onStockOut}) => (
  <BottomSheet visible={visible} onClose={onClose} title={title}>
    <BottomSheetAction label={stockIn} onPress={onStockIn} />
    <BottomSheetAction label={stockOut} onPress={onStockOut} />
  </BottomSheet>
);

const makeStyles = (_color: Colors) => ({
  body: {paddingBottom: space.x6},
  skeleton: {gap: space.x3, paddingTop: space.x2},
});
