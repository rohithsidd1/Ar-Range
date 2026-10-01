import React, {useState} from 'react';
import {Alert, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../../navigation/types';
import {isAlreadyDone} from '../../lib/idempotent';
import {useAppData, useAppUi} from '../../store/AppStore';
import {useLiveReload} from '../../store/useCloudRefresh';
import {openIssues, pendingRequests, pickedOutSheets} from '../../store/selectors';
import type {Sheet} from '../../store/types';
import {useThemedStyles} from '../../theme';
import {Chip, EmptyWarn, Screen} from '../../ui/primitives';
import {vibrateSuccess} from '../../utils/haptics';
import {DeskTab} from './DeskTab';
import {ProblemsTab} from './ProblemsTab';
import {RecentSection} from './RecentSection';
import {RequestsTab} from './RequestsTab';
import {ResolvePanel} from './ResolvePanel';
import {ReviewPanel} from './ReviewPanel';
import {makeStyles, type Tab} from './shared';

export type {Tab};
export {RecentSection};

type Props = NativeStackScreenProps<RootStackParamList, 'Inbox'>;

export const InboxScreen = ({navigation, route}: Props) => {
  const app = useAppData();
  const ui = useAppUi();
  const styles = useThemedStyles(makeStyles);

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
    if (p?.issueId) {
      return 'problems';
    }
    if (p?.requestId) {
      return 'requests';
    }
    if (p?.tab && permitted.includes(p.tab)) {
      return p.tab;
    }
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
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const live = useLiveReload(true, 'sheets');

  if (permitted.length === 0) {
    return (
      <Screen title="Inbox" live onBack={() => navigation.goBack()}>
        <EmptyWarn text="Nothing here needs you." />
      </Screen>
    );
  }
  const activeTab = permitted.includes(tab) ? tab : permitted[0];
  const waiting =
    (permitted.includes('problems') ? problems.length : 0) +
    (permitted.includes('requests') ? requests.length : 0) +
    (permitted.includes('desk') ? desk.length : 0);

  const panelIssue =
    panelIssueId != null
      ? (app.issues.find(i => i.id === panelIssueId) ?? null)
      : null;
  const panelRequest =
    panelRequestId != null
      ? (app.requests.find(r => r.id === panelRequestId) ?? null)
      : null;

  const receiveSheet = async (sheet: Sheet) => {
    if (receivingId) return;
    Alert.alert('Trolley received?', `This closes ${sheet.number}.`, [
      {text: 'NOT YET', style: 'cancel'},
      {
        text: 'RECEIVED',
        onPress: async () => {
          setReceivingId(sheet.id);
          const err = await app.confirmReceipt({sheet: sheet.id});
          setReceivingId(null);
          if (err) {
            if (isAlreadyDone(err)) {
              vibrateSuccess();
              app.say('Already recorded');
              return;
            }
            app.setBanner({title: 'Not received', text: err});
            return;
          }
          app.say(`${sheet.number} received.`);
        },
      },
    ]);
  };

  return (
    <Screen
      title="Inbox"
      live
      list
      liveState={live}
      sub={`${waiting} waiting`}
      onBack={() => navigation.goBack()}>
      {ui.banner ? (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>{ui.banner.title}</Text>
          <Text style={styles.bannerText}>{ui.banner.text}</Text>
        </View>
      ) : null}
      {panelIssue != null ? (
        <ResolvePanel
          issue={panelIssue}
          onClose={() => setPanelIssueId(null)}
        />
      ) : panelRequest != null ? (
        <ReviewPanel
          request={panelRequest}
          onClose={() => setPanelRequestId(null)}
        />
      ) : (
        <>
          <View style={styles.chips}>
            {permitted.includes('problems') ? (
              <Chip
                label={`Problems · ${problems.length}`}
                on={activeTab === 'problems'}
                onPress={() => setTab('problems')}
              />
            ) : null}
            {permitted.includes('requests') ? (
              <Chip
                label={`Item requests · ${requests.length}`}
                on={activeTab === 'requests'}
                onPress={() => setTab('requests')}
              />
            ) : null}
            {permitted.includes('desk') ? (
              <Chip
                label={`At the desk · ${desk.length}`}
                on={activeTab === 'desk'}
                onPress={() => setTab('desk')}
              />
            ) : null}
            <Chip
              label="Recent"
              on={showRecent}
              onPress={() => setShowRecent(v => !v)}
            />
          </View>
          {activeTab === 'problems' ? (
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
              receivingId={receivingId}
              onReceive={sheet => void receiveSheet(sheet)}
              onOpenSheet={id => navigation.navigate('SheetDetail', {id})}
            />
          )}
        </>
      )}
    </Screen>
  );
};
