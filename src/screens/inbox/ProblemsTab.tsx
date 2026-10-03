import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';

import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {lineById} from '../../store/selectors';
import type {SheetIssue} from '../../store/types';
import {useTheme} from '../../theme';
import {EmptyState, OfflineState} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {VoiceNotePlayer} from '../../ui/VoiceNotePlayer';
import {scrollDefaults} from '../../platform';
import {atTime, content, ProblemRow, SkeletonRows, voice} from './shared';
import {inboxStrings as s} from './strings';

/**
 * `24 — Problems` and its three states.
 *
 * One row per open issue: the item over its sheet-and-line caption, the
 * PROBLEM tag with its rack, the counted pair red when it differs, and the
 * voice note in its own row under the card when the picker left one. Loading,
 * empty and offline are the frames' own shapes, not a spinner.
 */
export const ProblemsTab: React.FC<{
  live: ReturnType<typeof useLiveReload>;
  problems: SheetIssue[];
  onOpenIssue: (id: string) => void;
}> = ({live, problems, onOpenIssue}) => {
  const app = useAppData();
  const {color} = useTheme();
  const {gutter} = useLayout();

  if (live.failed && problems.length === 0) {
    return (
      <OfflineState synced={`${s.synced} ${live.clock}`} onRetry={live.onReload} />
    );
  }

  return (
    <FlatList
      data={problems}
      renderItem={({item: issue}) => {
        const sheet = app.sheets.find(sh => sh.id === issue.sheetId);
        const line = lineById(app.sheets, issue.lineId);
        const asked = line?.qtyUnits ?? 0;
        const counted = issue.countedQty;
        return (
          <React.Fragment>
            <ProblemRow
              line={line}
              caption={`${s.sheetLine(
                sheet?.number ?? s.lineDash,
                line?.position ?? 0,
              )}, ${issue.raisedByName}, ${atTime(issue.createdAt)}`}
              rackCode={line?.rackCode ?? s.lineDash}
              counted={counted}
              asked={asked}
              differs={counted != null && counted !== asked}
              onPress={() => onOpenIssue(issue.id)}
            />
            {issue.voicePath ? (
              <View style={voice}>
                <VoiceNotePlayer path={issue.voicePath} />
              </View>
            ) : null}
          </React.Fragment>
        );
      }}
      keyExtractor={(_, i) => `problems-${i}`}
      initialNumToRender={12}
      windowSize={7}
      {...scrollDefaults}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={content(gutter)}
      ListEmptyComponent={
        live.busy ? (
          <SkeletonRows />
        ) : (
          <EmptyState icon="circle-check" title={s.noProblems} />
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
