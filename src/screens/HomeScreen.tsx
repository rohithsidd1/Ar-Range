import {useGo} from '../navigation/go';
import React, {useEffect, useMemo} from 'react';
import {View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';

import type {TabParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import {useThemedStyles, type Colors} from '../theme';
import {layout, space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  EmptyState,
  OfflineState,
  Screen,
  Skeleton,
  Stack,
  Stat,
  StatRow,
} from '../ui/primitives';
import {T} from '../ui/T';
import {PaneRow, RailShell, useRailNav} from '../ui/rail';
import {useLayout} from '../ui/responsive';
import {AttentionCard, HomeTiles, RecentSheetCard} from './home/parts';
import {buildAttention, buildRecent, sheetTags} from './home/data';

type Props = BottomTabScreenProps<TabParamList, 'HomeTab'>;

/**
 * Staff shell — Home. Matched to the `7 — *` frames in
 * `design/pages/05-staff-sheets-stock.html` (renders:
 * `design/renders/step7/7-*.png`).
 *
 * Zones, in frame order: header (title + greeting + live bit, search and
 * bell round buttons) · the two 88 px quick-action Tiles · needs attention
 * (only when a count is above zero) · the Today stat row · the Incoming and
 * Reserved pair when either is non-zero · recent sheets. An empty godown
 * replaces the body with the empty state.
 *
 * The old go-to grid and the old quick-action kicker are gone: neither is on
 * a frame, and the two quick actions are cards, not pills.
 */
export const HomeScreen = ({}: Props) => {
  const t = useStrings();
  const go = useGo();
  const app = useAppData();
  const styles = useThemedStyles(makeStyles);
  const {isTwoPane, showRail} = useLayout();
  const rail = useRailNav('home');
  const live = useLiveReload(true, 'full');
  const me = app.me;
  const refreshTodayCount = app.refreshTodayCount;
  const syncedAt = app.cloudSyncedAt;

  useEffect(() => {
    void refreshTodayCount();
  }, [refreshTodayCount, syncedAt]);

  const attention = useMemo(
    () => (me ? buildAttention(app, go, t) : []),
    [app, me, go, t],
  );
  const recent = useMemo(() => (me ? buildRecent(app, 2) : []), [app, me]);
  // `7 — Home, tablet` closes its body 24 under the last card; the 800 × 360
  // frame closes it 16. Declared before the first return so the loading branch
  // and the loaded one close the body the same way.
  const paneBottom = isTwoPane ? space.x6 : showRail ? space.x4 : space.x6;
  /**
   * Round 12: pull-to-refresh is the shell's (`Screen` draws the
   * `RefreshControl` and owns the pulling flag), so this file no longer keeps
   * its own. The state it needs is handed over instead.
   */
  const liveState = {
    onReload: live.onReload,
    busy: live.busy,
    failed: live.failed,
    clock: live.clock,
    syncBit: t('live'),
  };

  if (!me) {
    return <Skeleton h={400} />;
  }

  const unitsOnHand = app.racks.reduce((n, r) => n + app.rackUnits(r.code), 0);
  const noRacks = app.racks.length === 0;
  const attentionTotal = attention.reduce((n, a) => n + a.count, 0);
  const hour = new Date().getHours();
  const greeting = t(
    hour < 12 ? 'homeMorning' : hour < 17 ? 'homeAfternoon' : 'homeEvening',
  );

  const syncState = live.busy
    ? {kind: 'syncing' as const, label: t('syncing')}
    : live.failed
      ? {kind: 'offline' as const, onRetry: live.onReload, label: t('homeOfflineRetry')}
      : {
          kind: 'live' as const,
          clock: live.clock,
          label: t('live'),
        };

  // Round 12: the header goes in through `Screen`'s `header` slot and the body
  // through its children, so the 16 under the header hairline is the shell's
  // and not this file's. Before this the Home tiles sat flush against the
  // hairline, which is the defect the device showed.
  const headerNode = (
    <AppHeader
      title={t('homeTitle')}
      sub={t('homeGreetFmt', {
        greet: greeting,
        name: me.name.trim().split(' ')[0] ?? me.name,
      })}
      actions={[
        {icon: 'search', label: t('homeSearch'), onPress: () => go('Stock', {tab: 'find'})},
      ]}
      // The bell is always parked beside search; the red badge only counts
      // when there is something to count (`7 — Manager` draws it at 4).
      bell={{count: app.unreadCount, onPress: () => go('Notifications')}}
      syncState={syncState}
    />
  );

  if (!app.ready) {
    return (
      <Screen
        live
        liveState={liveState}
        bodyBottom={paneBottom}
        header={headerNode}>
        <View style={styles.loading}>
          <Skeleton h={88} />
          <Skeleton h={200} />
          <Skeleton h={96} />
        </View>
      </Screen>
    );
  }

  const offline = live.failed ? (
    <View style={styles.offline}>
      <OfflineState synced={`${t('synced')} ${live.clock}`} onRetry={live.onReload} />
    </View>
  ) : null;

  const quickActions = app.can('create_sheet') ? (
    <HomeTiles
      onStockIn={() => go('StockIn', {})}
      onStockOut={() => go('StockOut', {})}
    />
  ) : null;

  const attentionBlock = attention.length > 0 ? (
    <>
      <Kicker title={t('homeNeedsAttention')} meta={String(attentionTotal)} />
      <AttentionCard rows={attention} go={row => row.go()} />
    </>
  ) : null;

  const statsBlock = (
    <>
      <Kicker title={t('today')} />
      <StatRow>
        <Stat
          label={t('homeRacks')}
          value={app.racks.length.toLocaleString('en-IN')}
          unit={t('homeRacksUnit')}
        />
        <Stat
          label={t('homeOnHand')}
          value={unitsOnHand.toLocaleString('en-IN')}
          unit={t('units')}
          tone="ok"
        />
        <Stat
          label={t('homeMoved')}
          value={app.todayCount.toLocaleString('en-IN')}
          unit={t('units')}
        />
      </StatRow>
    </>
  );

  const flowBlock =
    app.incomingUnits > 0 || app.reservedUnits > 0 || app.atDeskUnits > 0 ? (
      <View style={styles.flowRow}>
        {app.incomingUnits > 0 ? (
          <Banner
            tone="in"
            icon="arrow-down-to-line"
            text={t('homeIncoming')}
            sub={`${app.incomingUnits.toLocaleString('en-IN')} ${t('units')}`}
            action={{label: t('homeOpen'), onPress: () => go('Sheets', {filter: 'in'})}}
          />
        ) : null}
        {app.atDeskUnits > 0 ? (
          <Banner
            tone="in"
            icon="package"
            text={t('homeAtDesk')}
            sub={`${app.atDeskUnits.toLocaleString('en-IN')} ${t('units')}`}
            action={{label: t('homeOpen'), onPress: () => go('Backlog')}}
          />
        ) : null}
        {app.reservedUnits > 0 ? (
          <Banner
            tone="out"
            icon="arrow-up-from-line"
            text={t('homeReserved')}
            sub={`${app.reservedUnits.toLocaleString('en-IN')} ${t('units')}`}
            action={{label: t('homeOpen'), onPress: () => go('Sheets', {filter: 'out'})}}
          />
        ) : null}
      </View>
    ) : null;

  const recentBlock = noRacks ? (
    <View style={styles.emptyWrap}>
      <EmptyState
        icon="warehouse"
        title={t('homeNoRacksYet')}
        action={
          app.can('create_rack')
            ? {label: t('homeCreateRack'), onPress: () => go('CreateRack')}
            : undefined
        }
      />
    </View>
  ) : recent.length > 0 ? (
    <>
      <Kicker title={t('homeRecentSheets')} />
      <Stack gap="x3">
        {recent.map(r => (
          <RecentSheetCard
            key={r.id}
            number={r.number}
            caption={`${r.who}, ${r.count} ${t(r.count === 1 ? 'homeLineOne' : 'homeLinePlural')}`}
            units={r.units}
            tags={sheetTags(r, t)}
            go={() => go('SheetDetail', {id: r.id})}
          />
        ))}
      </Stack>
    </>
  ) : null;

  /**
   * The two wide arrangements, and they are the same arrangement:
   * `7 — Home, tablet` (1280) and `7 — Home, landscape` (800 × 360) both put
   * the quick actions and Needs attention in the LEFT column and the stat row
   * and Recent sheets in the RIGHT one, 24 apart at 1280 and 16 apart in
   * landscape, behind the nav rail. Only the pane padding differs — 24 on the
   * two-pane frame, 20 in landscape — and each pane owns it, so the outer
   * gutter is 0 wherever the rail is drawn.
   */
  const body = showRail ? (
    <PaneRow>
      <View style={styles.pane}>
        {offline}
        {quickActions}
        {attentionBlock}
      </View>
      <View style={styles.pane}>
        {statsBlock}
        {flowBlock}
        {recentBlock}
      </View>
    </PaneRow>
  ) : (
    <>
      {offline}
      {quickActions}
      {attentionBlock}
      {statsBlock}
      {flowBlock}
      {recentBlock}
    </>
  );

  // The wide arrangements put the rail down the left of the whole screen, so
  // the rail wraps the shell rather than sitting inside it.
  const shell = (
    <Screen
      live
      liveState={liveState}
      bodyBottom={paneBottom}
      header={headerNode}>
      <View style={styles.body}>{body}</View>
    </Screen>
  );
  return showRail ? <RailShell {...rail}>{shell}</RailShell> : shell;
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {gap: space.x2},
  loading: {flex: 1, gap: space.x3, padding: space.x4},
  offline: {paddingBottom: space.x2},
  /** The wide arrangements put each column in a pane; the panes own padding. */
  paneRoot: {flex: 1, minWidth: 0},
  pane: {gap: space.x2},
  flowRow: {gap: space.x3, paddingTop: space.x2},
  emptyWrap: {flex: 1},
  /**
   * Zone kicker (`7 — Manager`): caps 13 label left, 13 count right — 24
   * above, 10 below the card that follows it.
   */
  kicker: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: space.x3,
    paddingTop: space.x6,
    paddingBottom: layout.cardGap,
  },
});

/**
 * KICKER — one zone's heading with its count, over Needs attention, Today and
 * Recent sheets.
 *
 * SENTENCE CASE, not caps. The frames draw these as 13 pt caps on 0.8 tracking,
 * and set in caps they read as three more labels competing with the tags and
 * the buttons around them — on a screen whose whole job is "what needs me".
 * So the title is the `section` role: 15/20 medium, sentence case, the same one
 * the list groups use for `New` and `Earlier`. That is a size UP and a weight
 * UP from the 13 pt caps it replaces, so the hierarchy is kept by being more
 * prominent, not by being shoutier — and the count beside it stays 13/18
 * secondary, which is what makes the heading read as the heading.
 */
const Kicker = ({title, meta}: {title: string; meta?: string}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.kicker}>
      <T v="section" numberOfLines={2}>
        {title}
      </T>
      {meta ? (
        <T v="caption" color="secondary" numberOfLines={2}>
          {meta}
        </T>
      ) : null}
    </View>
  );
};
