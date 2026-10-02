import {useGo} from '../navigation/go';
import React, {useEffect} from 'react';
import {RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {clockLabel, useAppData} from '../store/AppStore';
import {isStaleDraft} from '../store/selectors';
import {useLiveReload} from '../store/useCloudRefresh';
import {ROLE_LABEL} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {
  AppHeader,
  Card,
  EmptyState,
  Numeral,
  PrimaryButton,
  Row,
  SectionHeader,
  Skeleton,
  Stack,
  Stat,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

type GoCell = {
  key: string;
  icon: IconName;
  title: string;
  meta: string;
  go: () => void;
};

/**
 * Staff shell — Home (Admin · Manager · Floor Manager; one
 * permission-driven component). Zones: 1 stats · 2 needs attention ·
 * 3 flow · 4 actions · 5 go-to grid.
 */
export const HomeScreen = ({}: Props) => {
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {columns, gutter, isTablet} = useLayout();
  const live = useLiveReload(true, 'full');
  const me = app.me;
  const refreshTodayCount = app.refreshTodayCount;
  const syncedAt = app.cloudSyncedAt;

  useEffect(() => {
    void refreshTodayCount();
  }, [refreshTodayCount, syncedAt]);

  if (!me) {
    return <Skeleton h={400} />;
  }
  if (!app.ready) {
    return (
      <View style={styles.loading}>
        <Skeleton h={96} />
        <Skeleton h={64} />
        <Skeleton h={64} />
      </View>
    );
  }

  const unitsOnHand = app.racks.reduce((n, r) => n + app.rackUnits(r.code), 0);
  const noRacks = app.racks.length === 0;
  const todayMoves = app.todayCount;

  const inSheets = app.sheets.filter(
    s =>
      s.type === 'in' &&
      (s.status === 'open' ||
        s.status === 'assigned' ||
        s.status === 'in_progress' ||
        s.status === 'draft'),
  );
  const outSheets = app.sheets.filter(
    s =>
      s.type === 'out' &&
      (s.status === 'open' ||
        s.status === 'assigned' ||
        s.status === 'in_progress' ||
        s.status === 'picked' ||
        s.status === 'draft'),
  );

  const openIssues = app.openIssues();
  const pendingRequests = app.pendingRequests();
  const trolleys = app.sheets.filter(s => s.type === 'out' && s.status === 'picked');
  const unassigned = app.sheets.filter(s => s.status === 'open');
  const activeCount = app.activeSheets().length;

  const attention: Array<{title: string; go: () => void}> = [];
  if (app.can('resolve_issue') && openIssues.length > 0) {
    attention.push({
      title: `${openIssues.length} problem${openIssues.length === 1 ? '' : 's'} need you`,
      go: () => go('Inbox', {tab: 'problems'}),
    });
  }
  if (app.can('approve_catalog') && pendingRequests.length > 0) {
    attention.push({
      title: `${pendingRequests.length} item request${pendingRequests.length === 1 ? '' : 's'}`,
      go: () => go('Inbox', {tab: 'requests'}),
    });
  }
  if (app.can('confirm_receipt') && trolleys.length > 0) {
    attention.push({
      title: `${trolleys.length} ${trolleys.length === 1 ? 'trolley' : 'trolleys'} at the desk`,
      go: () => go('Inbox', {tab: 'desk'}),
    });
  }
  if (app.can('assign_sheet') && unassigned.length > 0) {
    attention.push({
      title: `${unassigned.length} ${unassigned.length === 1 ? 'sheet' : 'sheets'} not assigned`,
      go: () => go('Sheets'),
    });
  }
  if (app.can('assign_sheet')) {
    const staleHolding = app.sheets.filter(
      s =>
        s.type === 'out' &&
        isStaleDraft(s) &&
        s.lines.some(l => l.status === 'pending'),
    ).length;
    if (staleHolding > 0) {
      attention.push({
        title: `${staleHolding} stale sheet${staleHolding === 1 ? '' : 's'} holding stock`,
        go: () => go('Sheets'),
      });
    }
  }

  const cells: GoCell[] = [];
  cells.push({
    key: 'sheets',
    icon: 'clipboard-list',
    title: 'Sheets',
    meta: `${activeCount} active`,
    go: () => go('Sheets'),
  });
  if (app.can('find_stock')) {
    cells.push({
      key: 'find',
      icon: 'search',
      title: 'Find stock',
      meta: 'Where is this code?',
      go: () => go('Find', {}),
    });
  }
  cells.push({
    key: 'catalog',
    icon: 'package',
    title: 'Catalog',
    meta: `${app.skus.length} items`,
    go: () => go('Catalog'),
  });
  if (app.can('create_rack') || app.can('edit_rack') || app.can('archive_rack')) {
    cells.push({
      key: 'racks',
      icon: 'boxes',
      title: 'Racks',
      meta: `${app.racks.length} racks`,
      go: () => go('Racks'),
    });
  }
  if (app.can('view_history')) {
    cells.push({
      key: 'history',
      icon: 'history',
      title: 'History',
      meta: 'Full ledger',
      go: () => go('History'),
    });
  }
  if (app.can('resolve_issue') || app.can('approve_catalog')) {
    cells.push({
      key: 'inbox',
      icon: 'inbox',
      title: 'Inbox',
      meta: `${openIssues.length + pendingRequests.length} waiting`,
      go: () => go('Inbox'),
    });
  }
  if (app.can('manage_users')) {
    cells.push({
      key: 'users',
      icon: 'users',
      title: 'Users',
      meta: `${app.users.length} people`,
      go: () => go('Users'),
    });
  }
  cells.push({
    key: 'settings',
    icon: 'settings',
    title: 'Settings',
    meta: ROLE_LABEL[me.template],
    go: () => go('Settings'),
  });
  // Pad to a whole number of rows so the grid never leaves a hole.
  const pad = (columns - (cells.length % columns)) % columns;
  const padded = cells.concat(
    Array.from({length: pad}, (_, i) => ({key: `pad-${i}`}) as GoCell),
  );

  const stats: Array<{label: string; value: string; unit?: string}> = [
    {label: 'Racks', value: app.racks.length.toLocaleString('en-IN')},
    {label: 'Units on hand', value: unitsOnHand.toLocaleString('en-IN')},
    {label: 'Today', value: todayMoves.toLocaleString('en-IN')},
  ];
  // Tablet: Incoming and Reserved promoted from the flow strip.
  if (isTablet) {
    stats.push({
      label: 'Incoming',
      value: app.incomingUnits.toLocaleString('en-IN'),
      unit: 'units',
    });
    stats.push({
      label: 'Reserved',
      value: app.reservedUnits.toLocaleString('en-IN'),
      unit: 'units',
    });
  }

  const canSheets = app.can('create_sheet');
  const Refresh = (
    <RefreshControl
      refreshing={live.busy}
      onRefresh={live.onReload}
      tintColor={color.accent}
      colors={[color.accent]}
      progressBackgroundColor={color.ground}
      // No `title`: the iOS spinner caption is the platform's to draw. Ours
      // carried a line from before the release, which sat under the stats row
      // on pull and read as part of the design.
    />
  );

  return (
    <View style={styles.root}>
      <AppHeader
        title={app.godownName || 'Godown'}
        sub={`${me.name}, ${ROLE_LABEL[me.template]}`}
        bell={
          app.unreadCount > 0
            ? {
                count: app.unreadCount,
                onPress: () => go('Notifications'),
              }
            : undefined
        }
        syncState={
          live.busy
            ? {kind: 'syncing'}
            : live.failed
              ? {kind: 'offline', onRetry: live.onReload}
              : {kind: 'live', clock: clockLabel(app.cloudSyncedAt ?? undefined)}
        }
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={Refresh}
        contentContainerStyle={{paddingHorizontal: gutter, paddingBottom: space.x6}}>
        {/* 1 — Stats */}
        <View style={styles.statsRow}>
          {stats.map(s => (
            <View key={s.label} style={styles.statCell}>
              <Stat label={s.label} value={s.value} unit={s.unit} />
            </View>
          ))}
        </View>

        {/* 2 — Needs attention */}
        {attention.length > 0 ? (
          <>
            <SectionHeader title="Needs attention" />
            <Stack gap="x3">
              {attention.map(a => (
                <Card key={a.title} emphasis="warn" onPress={a.go}>
                  <Row
                    leading={<Icon name="alert-triangle" size={24} color={color.ink} />}
                    title={a.title}
                    trailing={undefined}
                  />
                </Card>
              ))}
            </Stack>
          </>
        ) : null}

        {/* 3 — Flow */}
        {!isTablet && (app.incomingUnits > 0 || app.reservedUnits > 0) ? (
          <>
            <SectionHeader title="Flow" />
            <View style={styles.flowRow}>
              {app.incomingUnits > 0 ? (
                <View style={styles.flowCell}>
                  <Card onPress={() => go('Sheets', {filter: 'in'})}>
                    <Stack gap="x2">
                      <T v="label" color="secondary">
                        Incoming · not shelved
                      </T>
                      <Numeral value={app.incomingUnits} unit="units" />
                      <T v="caption" color="secondary">
                        {`${inSheets.length} IN sheet${inSheets.length === 1 ? '' : 's'}`}
                      </T>
                    </Stack>
                  </Card>
                </View>
              ) : null}
              {app.reservedUnits > 0 ? (
                <View style={styles.flowCell}>
                  <Card onPress={() => go('Sheets', {filter: 'out'})}>
                    <Stack gap="x2">
                      <T v="label" color="secondary">
                        Reserved for dispatch
                      </T>
                      <Numeral value={app.reservedUnits} unit="units" />
                      <T v="caption" color="secondary">
                        {`${outSheets.length} OUT sheet${outSheets.length === 1 ? '' : 's'}`}
                      </T>
                    </Stack>
                  </Card>
                </View>
              ) : null}
            </View>
          </>
        ) : null}

        {/* 4 — Actions */}
        {canSheets ? (
          <>
            <SectionHeader title="Actions" />
            {/*
              Two equal halves holding a plain 56 px `PrimaryButton`.

              They rendered as two full-width pills on the `tall` 88 px tile
              variant, stacked in a column — which is neither the shell's
              button rule (a button is `buttonMetrics.primaryHeight`, never a
              share of its column) nor the design's two-up pair. A fixed
              `height` is the only thing that survives an ancestor that grows,
              so the fix is the shape rather than a number: the row's
              `alignItems: 'stretch'` divides the width between the two
              *cells*, and each button keeps its own `height` with no flex
              anywhere in its chain (`ui/buttonStyle.ts`, pinned by
              `buttonStyle.test.ts`; the layout by `homeActions.test.ts`).

              The frame draws this pair as 88 px cards with an icon disc. That
              is a `Card`, not a button — `HomeActionsTile` in Step 4 — so it
              is left here as the 56 px primary pill the rule asks for.
            */}
            <Stack direction="row" gap="x3" style={styles.actionsRow}>
              <View style={styles.actionCell}>
                <PrimaryButton
                  label="STOCK IN"
                  icon="arrow-down-to-line"
                  tone="ink"
                  onPress={() => go('StockIn', {})}
                />
              </View>
              <View style={styles.actionCell}>
                <PrimaryButton
                  label="STOCK OUT"
                  icon="arrow-up-from-line"
                  tone="accent"
                  onPress={() => go('StockOut', {})}
                />
              </View>
            </Stack>
          </>
        ) : null}

        {/* 5 — Go to, or the empty-racks EmptyState */}
        {noRacks ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon="boxes"
              title="No racks yet"
              body={
                app.can('create_rack')
                  ? 'Create racks before you can receive a truck.'
                  : 'Ask your manager to create racks.'
              }
              action={
                app.can('create_rack')
                  ? {
                      label: 'CREATE RACK',
                      onPress: () => go('CreateRack'),
                    }
                  : undefined
              }
            />
          </View>
        ) : (
          <>
            <SectionHeader title="Go to" />
            <View style={styles.grid}>
              {padded.map(c =>
                c.icon ? (
                  <View key={c.key} style={[styles.cell, {flexBasis: `${100 / columns}%`}]}>
                    <Card gapless onPress={c.go}>
                      <Stack gap="x2">
                        <Icon name={c.icon} size={24} color={color.ink} />
                        <T v="h3" numberOfLines={1}>
                          {c.title}
                        </T>
                        <T v="caption" color="secondary" numberOfLines={1}>
                          {c.meta}
                        </T>
                      </Stack>
                    </Card>
                  </View>
                ) : (
                  <View
                    key={c.key}
                    style={[styles.cell, {flexBasis: `${100 / columns}%`}]}
                    accessibilityElementsHidden
                  />
                ),
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  loading: {flex: 1, gap: space.x3, padding: space.x4, backgroundColor: color.ground},
  statsRow: {flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: space.x3},
  statCell: {flexGrow: 1, flexBasis: '30%' as const, minWidth: 96},
  flowRow: {flexDirection: 'row' as const, gap: space.x3},
  flowCell: {flex: 1, minWidth: 0},
  /** The two quick actions share the row; the buttons keep their own height. */
  actionsRow: {alignItems: 'stretch' as const},
  actionCell: {flex: 1, minWidth: 0},
  grid: {flexDirection: 'row' as const, flexWrap: 'wrap' as const},
  cell: {padding: space.x1, minHeight: 96},
  emptyWrap: {flex: 1},
});