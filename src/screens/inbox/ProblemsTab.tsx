import React from 'react';
import {FlatList, RefreshControl} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {lineById} from '../../store/selectors';
import type {SheetIssue} from '../../store/types';
import {useTheme} from '../../theme';
import {space} from '../../theme/tokens';
import {
  Card,
  EmptyState,
  Pill,
  Row,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {RecentSection} from './RecentSection';
import {atTime, KIND_LABEL} from './shared';
import {scrollDefaults} from '../../platform';

export const ProblemsTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  problems: SheetIssue[];
  showRecent: boolean;
  onOpenIssue: (id: string) => void;
}> = ({live, problems, showRecent, onOpenIssue}) => {
  const app = useAppData();
  const {color} = useTheme();
  const {gutter} = useLayout();

  return (
    <FlatList
      data={problems}
      renderItem={({item: issue}) => {
        const sheet = app.sheets.find(s => s.id === issue.sheetId);
        const line = lineById(app.sheets, issue.lineId);
        return (
          <Card
            emphasis="out"
            gapless
            onPress={() => onOpenIssue(issue.id)}>
            <Row
              leading={<Pill text={KIND_LABEL[issue.kind] ?? issue.kind} tone="bad" />}
              title={line?.skuName ?? 'Item'}
              sub={[
                `${sheet?.number ?? '…'} · line ${line?.position ?? '—'}`,
                line ? `${line.qtyUnits} → ${line.rackCode}` : null,
                issue.countedQty != null ? `counted ${issue.countedQty}` : null,
                `by ${issue.raisedByName} · ${atTime(issue.createdAt)}`,
                issue.voicePath ? 'voice note' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                issue.voicePath ? (
                  <VoiceNotePlayer path={issue.voicePath} />
                ) : undefined
              }
            />
          </Card>
        );
      }}
      keyExtractor={(_, index) => `problems-${index}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{paddingHorizontal: gutter, paddingBottom: space.x6}}
      ListEmptyComponent={
        <EmptyState
          icon="check"
          title="No open problems"
          body="Pickers will raise them here."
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
