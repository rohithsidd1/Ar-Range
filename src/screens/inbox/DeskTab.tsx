import React from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import type {Sheet} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {Kicker} from '../../ui/primitives';
import {atTime, makeStyles} from './shared';
import {RecentSection} from './RecentSection';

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
  const styles = useThemedStyles(makeStyles);

  const renderItem = ({item: sheet}: {item: Sheet}) => {
    const d = app.derived(sheet);
    return (
      <View key={sheet.id} style={styles.row}>
        <Pressable
          onPress={() => onOpenSheet(sheet.id)}
          style={styles.rowMain}>
          <Text style={styles.sheetNo}>{sheet.number}</Text>
          <Text style={styles.meta}>
            {d.totalLines} {d.totalLines === 1 ? 'line' : 'lines'} ·{' '}
            {d.totalUnits} units
          </Text>
          <Text style={styles.meta}>
            picked by {sheet.assignedToName ?? 'picker'} ·{' '}
            {atTime(sheet.pickedAt)}
          </Text>
        </Pressable>
        <Pressable
          onPress={receivingId ? undefined : () => onReceive(sheet)}
          disabled={!!receivingId}
          style={styles.receivedBtn}>
          <Text style={styles.receivedTxt}>
            {receivingId === sheet.id ? '…' : 'RECEIVED'}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <FlatList
      data={desk}
      renderItem={renderItem}
      keyExtractor={(_, index) => `desk-${index}`}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<Kicker pad>{`At the desk · ${desk.length}`}</Kicker>}
      ListEmptyComponent={<Text style={styles.empty}>No trolleys waiting.</Text>}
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
