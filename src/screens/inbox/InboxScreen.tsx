import {useGo} from '../../navigation/go';
import React, {useState} from 'react';
import {ScrollView, View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';

import {isAlreadyDone} from '../../lib/idempotent';
import type {TabParamList} from '../../navigation/types';
import {useAppData} from '../../store/AppStore';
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
import {RequestsTab} from './RequestsTab';
import {ResolvePanel} from './ResolvePanel';
import {ReviewPanel} from './ReviewPanel';
import {type Tab} from './shared';
import {inboxStrings as s} from './strings';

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
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');

  const problems = openIssues(app.issues);
  const requests = pendingRequests(app.requests);
  const desk = pickedOutSheets(app.sheets);

  const permitted: Tab[] = [
    ...(app.can('resolve_issue') ? (['problems'] as Tab[]) : []),
    ...(app.can('approve_catalog') ? (['requests'] as Tab[]) : []),
    ...(app.can('confirm_receipt') ? (['desk'] as Tab[]) : []),
  ];
  const loaded = !live.busy;
  const counts: Record<Tab, number | undefined> = {
    problems: loaded ? problems.length : undefined,
    requests: loaded ? requests.length : undefined,
    desk: loaded ? desk.length : undefined,
  };

  const [tab, setTab] = useState<Tab>(() => {
    const p = route.params;
    if (p?.issueId && permitted.includes('problems')) {
      return 'problems';
    }
    if (p?.requestId && permitted.includes('requests')) {
      return 'requests';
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
  const [receivingId, setReceivingId] = useState<string | null>(null);

  if (permitted.length === 0) {
    return (
      <View style={styles.root}>
        <AppHeader title={s.title} onBack={() => navigation.goBack()} />
        <EmptyState icon="inbox" title={s.nothingHere} body={s.noDesk} />
      </View>
    );
  }

  const activeTab = permitted.includes(tab) ? tab : permitted[0];
  const issue = issueId ? app.issues.find(i => i.id === issueId) ?? null : null;
  const review = requestId
    ? app.requests.find(r => r.id === requestId) ?? null
    : null;
  const rows =
    activeTab === 'problems' ? problems : activeTab === 'requests' ? requests : desk;

  const chips: Array<{label: string; value: string; count?: number}> = [];
  if (permitted.includes('problems')) {
    chips.push({label: s.problems, value: 'problems', count: counts.problems});
  }
  if (permitted.includes('requests')) {
    chips.push({label: s.requests, value: 'requests', count: counts.requests});
  }
  if (permitted.includes('desk')) {
    chips.push({label: s.desk, value: 'desk', count: counts.desk});
  }

  const receive = async (sheet: Sheet) => {
    setReceivingId(sheet.id);
    const err = await app.confirmReceipt({sheet: sheet.id});
    setReceivingId(null);
    if (err) {
      if (isAlreadyDone(err)) {
        hapticSuccess();
        app.say(s.alreadyDone);
        return;
      }
      app.setBanner({title: s.notReceived, text: err});
      return;
    }
    app.say(`${sheet.number} ${s.received.toLowerCase()}`);
  };

  const approve = async (request: CatalogRequest) => {
    const res = await app.approveCatalogRequest({
      request: request.id,
      name: request.name,
      skuCode: request.skuCode,
      packQty: request.packQty,
    });
    if (res.error) {
      if (isAlreadyDone(res.error)) {
        hapticSuccess();
        app.say(s.alreadyDone);
        return;
      }
      app.setBanner({title: s.notApproved, text: res.error});
      return;
    }
    app.say(request.name);
  };

  const reject = async (request: CatalogRequest) => {
    const ok = await confirm({
      title: s.rejectTitle,
      body: s.rejectBody(request.name),
      ok: s.rejectCta,
      destructive: true,
    });
    if (!ok) {
      return;
    }
    const err = await app.rejectCatalogRequest({request: request.id, reason: ''});
    if (err && !isAlreadyDone(err)) {
      app.setBanner({title: s.notRejected, text: err});
      return;
    }
    app.say(s.recentRejected);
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
          void approve(r);
        }}
        onReject={r => {
          void reject(r);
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
        title={s.title}
        syncState={
          live.busy
            ? {kind: 'syncing', label: s.syncing}
            : live.failed
              ? {kind: 'offline', onRetry: live.onReload, label: s.offline}
              : {kind: 'live', clock: live.clock, label: s.live}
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
            {s.last7}
          </T>
          <Toggle label={s.last7} value={showRecent} onChange={setShowRecent} />
        </View>
      ) : null}

      {issue ? (
        <ResolvePanel issue={issue} onClose={() => setIssueId(null)} />
      ) : review ? (
        <ReviewPanel request={review} onClose={() => setRequestId(null)} />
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
