import {useGo} from '../../navigation/go';
import React, {useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';

import {isAlreadyDone} from '../../lib/idempotent';
import type {TabParamList} from '../../navigation/types';
import {useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {useLiveReload} from '../../store/useCloudRefresh';
import {
  openIssues,
  pendingRequests,
  pickedOutSheets,
} from '../../store/selectors';
import type {CatalogRequest, Sheet} from '../../store/types';
import {useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {AppHeader, ChipRow, EmptyState, Toggle} from '../../ui/primitives';
import {useLayout} from '../../ui/responsive';
import {T} from '../../ui/T';
import {confirm, success as hapticSuccess} from '../../platform';
import {scrollDefaults} from '../../platform';
import {DeskTab} from './DeskTab';
import {ProblemsTab} from './ProblemsTab';
import {RecentSection} from './RecentSection';
import {RackRequestPanel} from './RackRequestPanel';
import {RacksTab} from './RacksTab';
import {RequestsTab} from './RequestsTab';
import {ResolvePanel} from './ResolvePanel';
import {ReviewPanel} from './ReviewPanel';
import {type Tab} from './shared';

export type {Tab};
export {RecentSection};

type Props = BottomTabScreenProps<TabParamList, 'InboxTab'>;

/**
 * Inbox — `24 — *` (`design/renders/step8/24-*.png`).
 *
 * One screen, three queues. The chips carry the counts, so a manager can see
 * where the work is without tapping; a count only appears once the data has
 * arrived, because a chip reading `0` while loading is a lie the floor would
 * act on. `Problems`, `Requests` and `Desk` appear only when the signed-in
 * role holds that desk permission.
 *
 * `Last 7 days` swaps the queue for the read-only receipts — the switch
 * rather than a fourth chip, which is what the frames draw — and the row it
 * sits in is only there when there is a queue to swap away from.
 *
 * The two panels are BottomSheets and the actions behind them are the same
 * store calls the old screen made: `resolveIssue`, `approveCatalogRequest`,
 * `rejectCatalogRequest`, `confirmReceipt`.
 */
export const InboxScreen = ({navigation, route}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');

  const problems = openIssues(app.issues);
  const requests = pendingRequests(app.requests);
  const desk = pickedOutSheets(app.sheets);
  const rackRequests = app.pendingRackRequests();

  const permitted: Tab[] = [
    ...(app.can('resolve_issue') ? (['problems'] as Tab[]) : []),
    ...(app.can('approve_catalog') ? (['requests'] as Tab[]) : []),
    ...(app.can('confirm_receipt') ? (['desk'] as Tab[]) : []),
    ...(app.can('allocate_rack') ? (['racks'] as Tab[]) : []),
  ];
  const loaded = !live.busy;
  const counts: Record<Tab, number | undefined> = {
    problems: loaded ? problems.length : undefined,
    requests: loaded ? requests.length : undefined,
    desk: loaded ? desk.length : undefined,
    racks: loaded ? rackRequests.length : undefined,
  };

  const [tab, setTab] = useState<Tab>(() => {
    const p = route.params;
    if (p?.issueId && permitted.includes('problems')) {
      return 'problems';
    }
    if (p?.requestId && permitted.includes('requests')) {
      return 'requests';
    }
    if (p?.rackRequestId && permitted.includes('racks')) {
      return 'racks';
    }
    if (p?.tab && permitted.includes(p.tab)) {
      return p.tab;
    }
    return permitted.find(t => (counts[t] ?? 0) > 0) ?? permitted[0];
  });
  const [showRecent, setShowRecent] = useState(false);
  const [issueId, setIssueId] = useState<string | null>(
    route.params?.issueId ?? null,
  );
  const [requestId, setRequestId] = useState<string | null>(
    route.params?.requestId ?? null,
  );
  const [rackRequestId, setRackRequestId] = useState<string | null>(
    route.params?.rackRequestId ?? null,
  );
  const [receivingId, setReceivingId] = useState<string | null>(null);

  if (permitted.length === 0) {
    return (
      <View style={styles.root}>
         <AppHeader title={t('inboxTitle')} onBack={() => navigation.goBack()} />
         <EmptyState icon="inbox" title={t('inboxNothingHere')} body={t('inboxNoDesk')} />
      </View>
    );
  }

  const activeTab = permitted.includes(tab) ? tab : permitted[0];
  const issue = issueId ? app.issues.find(i => i.id === issueId) ?? null : null;
  const review = requestId
    ? app.requests.find(r => r.id === requestId) ?? null
    : null;
  const rackReview = rackRequestId
    ? app.rackRequests.find(r => r.id === rackRequestId) ?? null
    : null;
  const rows =
    activeTab === 'problems'
      ? problems
      : activeTab === 'requests'
        ? requests
        : activeTab === 'racks'
          ? rackRequests
          : desk;

  const chips: Array<{label: string; value: string; count?: number}> = [];
  if (permitted.includes('problems')) {
     chips.push({label: t('inboxProblems'), value: 'problems', count: counts.problems});
  }
  if (permitted.includes('requests')) {
     chips.push({label: t('inboxRequests'), value: 'requests', count: counts.requests});
  }
  if (permitted.includes('desk')) {
     chips.push({label: t('inboxDesk'), value: 'desk', count: counts.desk});
  }
  if (permitted.includes('racks')) {
     chips.push({label: t('inboxRacks'), value: 'racks', count: counts.racks});
  }

  const receive = async (sheet: Sheet) => {
    setReceivingId(sheet.id);
    const result = await app.confirmReceiptResult({sheet: sheet.id});
    setReceivingId(null);
    if (result.error) {
      if (isAlreadyDone(result)) {
        hapticSuccess();
         app.say(t('inboxAlreadyDone'));
        return;
      }
       app.setBanner({title: t('inboxNotReceived'), text: result.error});
      return;
    }
     app.say(`${sheet.number} ${t('inboxReceived')}`);
  };

  const reject = async (request: CatalogRequest) => {
    const ok = await confirm({
       title: t('inboxRejectTitle'),
       body: t('inboxRejectBodyFmt', {name: request.name}),
       ok: t('inboxRejectCta'),
      destructive: true,
    });
    if (!ok) {
      return;
    }
    const result = await app.rejectCatalogRequestResult({request: request.id, reason: ''});
    if (result.error && !isAlreadyDone(result)) {
       app.setBanner({title: t('inboxNotRejected'), text: result.error});
      return;
    }
     app.say(t('inboxRecentRejected'));
  };

  const list =
    activeTab === 'problems' ? (
      <ProblemsTab live={live} problems={problems} onOpenIssue={setIssueId} />
    ) : activeTab === 'requests' ? (
      <RequestsTab
        live={live}
        requests={requests}
        onOpenRequest={setRequestId}
        onApprove={r => {
          // An approval names the item's racks now (§20), so the row hands
          // over to the review panel instead of acting blind.
          setRequestId(r.id);
        }}
        onReject={r => {
          void reject(r);
        }}
      />
    ) : activeTab === 'racks' ? (
      <RacksTab
        live={live}
        requests={rackRequests}
        racks={app.racks}
        onOpenRequest={setRackRequestId}
        onApprove={r => {
          // An approval names a rack, so the row hands over to the panel
          // with the proposal pre-selected rather than acting blind.
          setRackRequestId(r.id);
        }}
        onReject={r => {
          // A rejection carries a reason, which only the panel collects.
          setRackRequestId(r.id);
        }}
      />
    ) : (
      <DeskTab
        live={live}
        desk={desk}
        receivingId={receivingId}
        onReceive={sheet => {
          void receive(sheet);
        }}
        onOpenSheet={id => go('SheetDetail', {id})}
      />
    );

  return (
    <View style={styles.root}>
      <AppHeader
         title={t('inboxTitle')}
        syncState={
          live.busy
             ? {kind: 'syncing', label: t('inboxSyncing')}
            : live.failed
               ? {kind: 'offline', onRetry: live.onReload, label: t('inboxOffline')}
               : {kind: 'live', clock: live.clock, label: t('inboxLive')}
        }
      />
      <View style={[styles.chips, {paddingHorizontal: gutter}]}>
        <ChipRow
          items={chips}
          selected={showRecent ? '' : activeTab}
          onSelect={v => {
            setShowRecent(false);
            setTab(v as Tab);
          }}
        />
      </View>

      {rows.length > 0 || showRecent ? (
        <View style={[styles.switchRow, {paddingHorizontal: gutter}]}>
          <View style={styles.switchSpacer} />
          <T v="caption" color="secondary">
             {t('inboxLast7')}
          </T>
           <Toggle label={t('inboxLast7')} value={showRecent} onChange={setShowRecent} />
        </View>
      ) : null}

      {issue ? (
        <ResolvePanel issue={issue} onClose={() => setIssueId(null)} />
      ) : review ? (
        <ReviewPanel request={review} onClose={() => setRequestId(null)} />
      ) : rackReview ? (
        <RackRequestPanel request={rackReview} onClose={() => setRackRequestId(null)} />
      ) : showRecent ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          {...scrollDefaults}
          contentContainerStyle={[
            styles.body,
            {paddingHorizontal: gutter, paddingBottom: space.x6},
          ]}>
          <RecentSection />
        </ScrollView>
      ) : (
        list
      )}
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  chips: {paddingVertical: space.x2},
  /**
   * The recent-activity body. Its top is `Screen`'s — the 16 under the header
   * hairline — so this style keeps only its bottom close. (Round 13.)
   */
  body: {},
  /** 32 high: the label and the 52 x 32 switch the frames draw. */
  switchRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    gap: space.x2,
    minHeight: 32,
  },
  switchSpacer: {flex: 1, minWidth: 0},
});
