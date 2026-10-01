import React from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {lineById} from '../../store/selectors';
import type {SheetIssue} from '../../store/types';
import {useTheme, useThemedStyles} from '../../theme';
import {Kicker} from '../../ui/primitives';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {atTime, KIND_LABEL, makeStyles} from './shared';
import {RecentSection} from './RecentSection';

export const ProblemsTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  problems: SheetIssue[];
  showRecent: boolean;
  onOpenIssue: (id: string) => void;
}> = ({live, problems, showRecent, onOpenIssue}) => {
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  const renderItem = ({item: issue}: {item: SheetIssue}) => {
    const sheet = app.sheets.find(s => s.id === issue.sheetId);
    const line = lineById(app.sheets, issue.lineId);
    return (
      <View key={issue.id} style={styles.row}>
        <Pressable
          onPress={() => onOpenIssue(issue.id)}
          style={styles.rowNav}>
          <Text style={styles.kicker}>
            {sheet?.number ?? '…'} · line {line?.position ?? '—'}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {line?.skuName ?? 'Item'}
          </Text>
          <Text style={styles.meta}>
            {line ? `${line.qtyUnits} → ${line.rackCode}` : ''}
            {issue.countedQty != null ? ` · counted ${issue.countedQty}` : ''}
          </Text>
          <Text style={styles.meta}>
            by {issue.raisedByName} · {atTime(issue.createdAt)}
            {issue.voicePath ? ' · voice note' : ''}
          </Text>
        </Pressable>
        <View style={styles.rowSide}>
          <View style={styles.kindPill}>
            <Text style={styles.kindTxt}>
              {KIND_LABEL[issue.kind] ?? issue.kind}
            </Text>
          </View>
          {issue.voicePath ? (
            <VoiceNotePlayer path={issue.voicePath} />
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <FlatList
      data={problems}
      renderItem={renderItem}
      keyExtractor={(_, index) => `problems-${index}`}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={<Kicker pad>{`Problems · ${problems.length}`}</Kicker>}
      ListEmptyComponent={<Text style={styles.empty}>No open problems.</Text>}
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
