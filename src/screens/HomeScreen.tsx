import {useGo} from '../navigation/go';
import React, {useEffect, useMemo} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useLiveReload} from '../store/useCloudRefresh';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {
  AppHeader,
  Banner,
  EmptyState,
  OfflineState,
  SectionHeader,
  Skeleton,
  Stack,
  Stat,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {refreshControlProps} from '../platform';
import {AttentionCard, HomeTiles, RecentSheetCard} from './home/parts';
import {buildAttention, buildRecent, sheetTags} from './home/data';
import {greetingFor, homeStrings as s} from './home/strings';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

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
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'full');
  const me = app.me;
  const refreshTodayCount = app.refreshTodayCount;
  const syncedAt = app.cloudSyncedAt;

  useEffect(() => {
    void refreshTodayCount();
  }, [refreshTodayCount, syncedAt]);

  const attention = useMemo(
    () => (me ? buildAttention(app, go) : []),
    [app, me, go],
  );
  const recent = useMemo(() => (me ? buildRecent(app, 2) : []), [app, me]);

  if (!me) {
    return <Skeleton h={400} />;
  }

  const unitsOnHand = app.racks.reduce((n, r) => n + app.rackUnits(r.code), 0);
  const noRacks = app.racks.length === 0;
  const attentionTotal = attention.reduce((n, a) => n + a.count, 0);

  const syncState = live.busy
    ? {kind: 'syncing' as const, label: s.syncing}
    : live.failed
      ? {kind: 'offline' as const, onRetry: live.onReload, label: `${s.tapToRetry}`}
      : {
          kind: 'live' as const,
          clock: live.clock,
          label: s.live,
        };

  if (!app.ready) {
    return (
      <View style={styles.root}>
        <AppHeader title={s.title} />
        <View style={styles.loading}>
          <Skeleton h={88} />
          <Skeleton h={200} />
          <Skeleton h={96} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AppHeader
        title={s.title}
        sub={greetingFor(me.name.trim().split(' ')[0] ?? me.name, new Date())}
        actions={[
          {icon: 'search', label: 'Search', onPress: () => go('Find', {})},
        ]}
        bell={
          app.unreadCount > 0
            ? {count: app.unreadCount, onPress: () => go('Notifications')}
            : undefined
        }
        syncState={syncState}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color)}
            refreshing={live.busy}
            onRefresh={live.onReload}
          />
        }
        contentContainerStyle={[
          styles.body,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}>
        {live.failed ? (
          <View style={styles.offline}>
            <OfflineState
              synced={`${s.synced} ${live.clock}`}
              onRetry={live.onReload}
            />
          </View>
        ) : null}

        {app.can('create_sheet') ? (
          <HomeTiles
            onStockIn={() => go('StockIn', {})}
            onStockOut={() => go('StockOut', {})}
          />
        ) : null}

        {attention.length > 0 ? (
          <>
            <SectionHeader
              title={s.needsAttention}
              meta={String(attentionTotal)}
            />
            <AttentionCard rows={attention} go={row => row.go()} />
          </>
        ) : null}

        <SectionHeader title={s.today} />
        <View style={styles.statRow}>
          <View style={styles.statCell}>
            <Stat
              label={s.racks}
              value={app.racks.length.toLocaleString('en-IN')}
              unit={s.racksUnit}
            />
          </View>
          <View style={styles.statCell}>
            <Stat
              label={s.onHand}
              value={unitsOnHand.toLocaleString('en-IN')}
              unit={s.units}
              tone="ok"
            />
          </View>
          <View style={styles.statCell}>
            <Stat
              label={s.moved}
              value={app.todayCount.toLocaleString('en-IN')}
              unit={s.units}
            />
          </View>
        </View>

        {app.incomingUnits > 0 || app.reservedUnits > 0 ? (
          <View style={styles.flowRow}>
            {app.incomingUnits > 0 ? (
              <Banner
                tone="in"
                icon="arrow-down-to-line"
                text={s.incoming}
                sub={`${app.incomingUnits.toLocaleString('en-IN')} ${s.units}`}
                action={{label: 'Open', onPress: () => go('Sheets', {filter: 'in'})}}
              />
            ) : null}
            {app.reservedUnits > 0 ? (
              <Banner
                tone="out"
                icon="arrow-up-from-line"
                text={s.reserved}
                sub={`${app.reservedUnits.toLocaleString('en-IN')} ${s.units}`}
                action={{label: 'Open', onPress: () => go('Sheets', {filter: 'out'})}}
              />
            ) : null}
          </View>
        ) : null}

        {noRacks ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon="warehouse"
              title={s.noRacksYet}
              action={
                app.can('create_rack')
                  ? {label: s.createRack, onPress: () => go('CreateRack')}
                  : undefined
              }
            />
          </View>
        ) : recent.length > 0 ? (
          <>
            <SectionHeader title={s.recentSheets} />
            <Stack gap="x3">
              {recent.map(r => (
                <RecentSheetCard
                  key={r.id}
                  number={r.number}
                  caption={`${r.who}, ${r.count} ${s.lines(r.count)}`}
                  units={r.units.toLocaleString('en-IN')}
                  tags={sheetTags(r)}
                  go={() => go('SheetDetail', {id: r.id})}
                />
              ))}
            </Stack>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  body: {gap: space.x2},
  loading: {flex: 1, gap: space.x3, padding: space.x4},
  offline: {paddingBottom: space.x2},
  statRow: {flexDirection: 'row' as const, gap: space.x3},
  statCell: {flex: 1, minWidth: 0},
  flowRow: {gap: space.x3, paddingTop: space.x2},
  emptyWrap: {flex: 1},
});