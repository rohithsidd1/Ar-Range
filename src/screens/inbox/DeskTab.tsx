import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import type {Sheet} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Card,
  EmptyState,
  PrimaryButton,
  Row,
  Stack,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {RecentSection} from './RecentSection';
import {atTime} from './shared';
import {scrollDefaults} from '../../platform';

/**
 * Trolleys at the desk. RECEIVED is the row's own inline action — allowed,
 * because it is not a list-level action under the list.
 */
export const DeskTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  desk: Sheet[];
  showRecent: boolean;
  receivingId: string | null;
  onReceive: (sheet: Sheet) => void;
  onOpenSheet: (id: string) => void;
}> = ({live, desk, showRecent, receivingId, onReceive, onOpenSheet}) => {
  const app = useAppData();
  const {color} = useTheme();
  const {gutter} = useLayout();

  return (
    <FlatList
      data={desk}
      renderItem={({item: sheet}) => {
        const d = app.derived(sheet);
        return (
          <Card gapless>
            <Row
              title={sheet.number}
              sub={[
                `${d.totalLines} ${d.totalLines === 1 ? 'line' : 'lines'} · ${
                  d.totalUnits
                } units`,
                `picked by ${sheet.assignedToName ?? 'picker'} · ${atTime(
                  sheet.pickedAt,
                )}`,
              ].join(' · ')}
              onPress={() => onOpenSheet(sheet.id)}
              trailing={
                <View style={styles.receiveCell}>
                  <PrimaryButton
                    label="Received"
                    tone="accent"
                    onPress={() => onReceive(sheet)}
                    busy={receivingId === sheet.id}
                    disabled={!!receivingId}
                  />
                </View>
              }
            />
          </Card>
        );
      }}
      keyExtractor={(_, index) => `desk-${index}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{paddingHorizontal: gutter, paddingBottom: space.x6}}
      ListEmptyComponent={
        <EmptyState
          icon="clipboard-list"
          title="No trolleys waiting"
          body="Picked outward sheets arrive here."
        />
      }
      ListFooterComponent={showRecent ? <RecentSection /> : null}
      refreshControl={
        <RefreshControl
          refreshing={live.busy}
          onRefresh={live.onReload}
          tintColor={color.accent}
          colors={[color.accent]}
          progressBackgroundColor={color.ground}
          title="Release for live stock"
          titleColor={color.n700}
        />
      }
    />
  );
};

const styles = {
  receiveCell: {minWidth: 128},
};

void Stack;
void T;