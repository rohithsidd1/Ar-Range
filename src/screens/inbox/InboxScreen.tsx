import {useGo} from '../../navigation/go';
import React, {useState} from 'react';
import {View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {openIssues, pendingRequests, pickedOutSheets} from '../../store/selectors';
import type {Sheet} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {
  AppHeader,
  BottomSheet,
  BottomSheetAction,
  ChipRow,
  EmptyState,
} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {DeskTab} from './DeskTab';
import {ProblemsTab} from './ProblemsTab';
import {RecentSection} from './RecentSection';
import {RequestsTab} from './RequestsTab';
import {ResolvePanel} from './ResolvePanel';
import {ReviewPanel} from './ReviewPanel';
import {type Tab} from './shared';

export type {Tab};
export {RecentSection};

type Props = NativeStackScreenProps<RootStackParamList, 'Inbox'>;

/** Inbox — a list screen, so no BottomBar; panels come in BottomSheets. */
export const InboxScreen = ({navigation, route}: Props) => {
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();

  const problems = openIssues(app.issues);
  const requests = pendingRequests(app.requests);
  const desk = pickedOutSheets(app.sheets);

  const permitted: Tab[] = [
    ...(app.can('resolve_issue') ? (['problems'] as Tab[]) : []),
    ...(app.can('approve_catalog') ? (['requests'] as Tab[]) : []),
    ...(app.can('confirm_receipt') ? (['desk'] as Tab[]) : []),
  ];
  const counts: Record<Tab, number> = {
    problems: problems.length,
    requests: requests.length,
    desk: desk.length,
  };
  const defaultTab = (): Tab => {
    const p = route.params;
    if (p?.issueId) return 'problems';
    if (p?.requestId) return 'requests';
    if (p?.tab && permitted.includes(p.tab)) return p.tab;
    return permitted.find(t => counts[t] > 0) ?? permitted[0];
  };

  const [tab, setTab] = useState<Tab>(defaultTab);
  const [panelIssueId, setPanelIssueId] = useState<string | null>(
    route.params?.issueId ?? null,
  );
  const [panelRequestId, setPanelRequestId] = useState<string | null>(
    route.params?.requestId ?? null,
  );
  const [showRecent, setShowRecent] = useState(false);
  const [confirmSheet, setConfirmSheet] = useState<Sheet | null>(null);
  const live = useLiveReload(true, 'sheets');

  if (permitted.length === 0) {
    return (
      <View style={styles.root}>
        <AppHeader title="Inbox" onBack={() => navigation.goBack()} />
        <EmptyState
          icon="inbox"
          title="Nothing here needs you"
          body="You do not hold a desk permission."
        />
      </View>
    );
  }
  const activeTab = permitted.includes(tab) ? tab : permitted[0];
  const waiting =
    (permitted.includes('problems') ? problems.length : 0) +
    (permitted.includes('requests') ? requests.length : 0) +
    (permitted.includes('desk') ? desk.length : 0);

  const panelIssue =
    panelIssueId != null
      ? app.issues.find(i => i.id === panelIssueId) ?? null
      : null;
  const panelRequest =
    panelRequestId != null
      ? app.requests.find(r => r.id === panelRequestId) ?? null
      : null;

  const receiveSheet = async (sheet: Sheet) => {
    const err = await app.confirmReceipt({sheet: sheet.id});
    if (err) {
      if (isAlreadyDone(err)) {
        app.say('Already recorded');
        return;
      }
      app.setBanner({title: 'Not received', text: err});
      return;
    }
    app.say(`${sheet.number} received.`);
  };

  const tabs: Array<{label: string; value: string}> = [];
  if (permitted.includes('problems')) {
    tabs.push({label: 'Problems', value: 'problems'});
  }
  if (permitted.includes('requests')) {
    tabs.push({label: 'Item requests', value: 'requests'});
  }
  if (permitted.includes('desk')) {
    tabs.push({label: 'At the desk', value: 'desk'});
  }
  tabs.push({label: 'Recent', value: 'recent'});

  return (
    <View style={styles.root}>
      <AppHeader
        title="Inbox"
        sub={`${waiting} waiting`}
        onBack={() => navigation.goBack()}
        syncState={
          live.busy
            ? {kind: 'syncing'}
            : live.failed
              ? {kind: 'offline', onRetry: live.onReload}
              : {kind: 'live', clock: live.clock}
        }
      />
      <View style={[styles.tabs, {paddingHorizontal: gutter}]}>
        <ChipRow
          items={tabs.map(t => ({
            label: t.label,
            value: t.value,
            count: t.value === 'recent' ? undefined : counts[t.value as Tab],
          }))}
          selected={showRecent ? 'recent' : activeTab}
          onSelect={v => {
            if (v === 'recent') {
              setShowRecent(prev => !prev);
              return;
            }
            setShowRecent(false);
            setTab(v as Tab);
          }}
        />
      </View>

      {panelIssue != null ? (
        <ResolvePanel issue={panelIssue} onClose={() => setPanelIssueId(null)} />
      ) : panelRequest != null ? (
        <ReviewPanel request={panelRequest} onClose={() => setPanelRequestId(null)} />
      ) : showRecent ? (
        <View style={{paddingHorizontal: gutter}}>
          <RecentSection />
        </View>
      ) : activeTab === 'problems' ? (
        <ProblemsTab
          live={live}
          problems={problems}
          showRecent={showRecent}
          onOpenIssue={setPanelIssueId}
        />
      ) : activeTab === 'requests' ? (
        <RequestsTab
          live={live}
          requests={requests}
          showRecent={showRecent}
          onOpenRequest={setPanelRequestId}
        />
      ) : (
        <DeskTab
          live={live}
          desk={desk}
          showRecent={showRecent}
          receivingId={null}
          onReceive={sheet => setConfirmSheet(sheet)}
          onOpenSheet={id => go('SheetDetail', {id})}
        />
      )}

      {confirmSheet ? (
        <BottomSheet
          title="Trolley received?"
          onClose={() => setConfirmSheet(null)}>
          <T v="body" color="secondary">
            {`This closes ${confirmSheet.number}.`}
          </T>
          <BottomSheetAction
            label="RECEIVED"
            kind="accent"
            onPress={() => {
              const s = confirmSheet;
              setConfirmSheet(null);
              void receiveSheet(s);
            }}
          />
          <BottomSheetAction
            label="Not yet"
            onPress={() => setConfirmSheet(null)}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  tabs: {paddingVertical: space.x2},
});
