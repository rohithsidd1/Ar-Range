import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import type {Sheet} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {EmptyState, OfflineState, PrimaryButton} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {scrollDefaults} from '../../platform';
import {content, DeskRow, SkeletonRows} from './shared';
import {inboxStrings as s} from './strings';

/**
 * `24 — At desk` and its three states.
 *
 * One row per outward sheet that has been picked and has not been received,
 * with `Received` in its own full-width pill under the card. That is a
 * list-level action, so it is deliberately outside the row's own hit area —
 * tapping the card opens the sheet, tapping the pill closes it.
 */
export const DeskTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  desk: Sheet[];
  receivingId: string | null;
  onReceive: (sheet: Sheet) => void;
  onOpenSheet: (id: string) => void;
}> = ({live, desk, receivingId, onReceive, onOpenSheet}) => {
  const app = useAppData();
  const {color} = useTheme();
  const {gutter} = useLayout();

  if (live.failed && desk.length === 0) {
    return (
      <OfflineState synced={`${s.synced} ${live.clock}`} onRetry={live.onReload} />
    );
  }

  return (
    <FlatList
      data={desk}
      renderItem={({item}) => (
        <React.Fragment>
          <DeskRow
            sheet={item}
            units={app.derived(item).totalUnits}
            onPress={() => onOpenSheet(item.id)}
          />
          <View style={pill}>
            <PrimaryButton
              label={s.received}
              icon="check"
              onPress={() => onReceive(item)}
              busy={receivingId === item.id}
              disabled={!!receivingId}
            />
          </View>
        </React.Fragment>
      )}
      keyExtractor={(_, i) => `desk-${i}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={content(gutter)}
      ListEmptyComponent={
        live.busy ? (
          <SkeletonRows />
        ) : (
          <EmptyState icon="circle-check" title={s.nothingAtDesk} />
        )
      }
      refreshControl={
        <RefreshControl
          refreshing={live.busy}
          onRefresh={live.onReload}
          tintColor={color.ink}
          colors={[color.ink]}
          progressBackgroundColor={color.paper}
        />
      }
    />
  );
};

/** The gap between the card and its `Received` pill. */
const pill = {paddingBottom: space.x2};
