import React from 'react';
import {Pressable, RefreshControl, ScrollView, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {
  navigateToPushTarget,
  routeForPush,
  type PushData,
} from '../push/routing';
import {clockLabel, todayLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import type {AppNotification} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {radius, space} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {EmptyState, OfflineState, RoundButton, Skeleton} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {refreshControlProps, scrollDefaults} from '../platform';
import {useEdges} from '../platform';
import {pressedStyle, rippleFor} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

/**
 * Copy for this screen, in one map. Staff screens stay English until
 * Step 10; nothing outside this map may carry screen copy. The picker
 * branches below read `tr()` instead, as today.
 */
export const notificationStrings = {
  title: 'NOTIFICATIONS',
  back: 'Back',
  markRead: 'Mark all read',
  new: 'New',
  earlier: 'Earlier',
  empty: 'All caught up',
  synced: 'Synced',
  neverSynced: 'Not synced yet',
};

/** Kind disc: glyph + tint, off the `5 — List` frame. */
const KIND: Record<AppNotification['kind'], {icon: IconName; tone: 'red' | 'green' | 'amber' | 'blue' | 'grey'}> = {
  sheet_assigned: {icon: 'user', tone: 'grey'},
  sheet_reassigned: {icon: 'undo-2', tone: 'amber'},
  sheet_cancelled: {icon: 'circle-x', tone: 'red'},
  sheet_completed: {icon: 'circle-check', tone: 'green'},
  sheet_picked: {icon: 'shopping-cart', tone: 'amber'},
  line_escalated: {icon: 'circle-alert', tone: 'red'},
  issue_resolved: {icon: 'badge-check', tone: 'green'},
  catalog_request: {icon: 'tag', tone: 'blue'},
  catalog_approved: {icon: 'badge-check', tone: 'green'},
  catalog_rejected: {icon: 'circle-x', tone: 'red'},
};

const stampOf = (iso: string): string => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const s = stamp(d);
  return s.day === todayLabel() ? s.time : `${s.day} ${s.time}`;
};

/**
 * Staff shell — Notifications.
 *
 * Matched to the `5 — *` frames in `design/pages/04-shared.html`
 * (renders: `design/renders/step6/05-*.png`): a centred caps header with a
 * back chevron and a mark-read check, then the `New` card (unread, with the
 * count) and the `Earlier` card. Rows are a 36 tinted disc, a 16/22 title
 * with a 13/18 sub, and the time with the red unread dot — no chevrons.
 * Empty is the bell disc with `All caught up`; loading is skeleton bars;
 * offline is the retry card. Taps route through `routeForPush` as today.
 */
export const NotificationsScreen = ({navigation}: Props) => {
  const s = notificationStrings;
  const app = useAppData();
  const tr = useStrings();
  const picker = app.isPickerOnly();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const edges = useEdges();
  const live = useLiveReload(true, 'sheets');
  const rows = [...app.notifications].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const fresh = rows.filter(n => !n.readAt);
  const earlier = rows.filter(n => n.readAt);

  const open = (n: AppNotification) => {
    void app.markNotificationsRead({ids: [n.id]}).then(err => {
      if (err) {
        app.say(err);
      }
    });
    const target = routeForPush(app, {
      kind: n.kind,
      sheetId: n.sheetId ?? undefined,
      lineId: n.lineId ?? undefined,
      issueId: n.issueId ?? undefined,
      requestId: n.requestId ?? undefined,
    } satisfies PushData);
    if (!target) {
      return;
    }
    navigateToPushTarget(navigation, target);
  };

  const markAll = () => {
    void app.markNotificationsRead({}).then(err => {
      if (err) {
        app.say(err);
      }
    });
  };

  const card = (items: AppNotification[]) => (
    <View style={styles.card}>
      {items.map((item, i) => {
        const meta = KIND[item.kind] ?? {icon: 'info' as IconName, tone: 'grey' as const};
        const glyph =
          meta.tone === 'amber' ? color.statusIcon.amber : toneColor(color, meta.tone);
        return (
          <View key={String(item.id)}>
            {i > 0 ? <View style={styles.hairline} /> : null}
            <Pressable
              onPress={() => open(item)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              android_ripple={rippleFor('row', color.divider)}
              style={state => [styles.row, pressedStyle('row')(state)]}>
              <View style={[styles.disc, {backgroundColor: color.tint[meta.tone]}]}>
                <Icon name={meta.icon} size={20} color={glyph} />
              </View>
              <View style={styles.rowText}>
                <T v="h3" numberOfLines={1}>
                  {item.title}
                </T>
                {item.body ? (
                  <T v="caption" color="secondary" numberOfLines={1}>
                    {item.body}
                  </T>
                ) : null}
              </View>
              <View style={styles.rowMeta}>
                <T v="caption" color="secondary" numberOfLines={1}>
                  {stampOf(item.createdAt) || clockLabel()}
                </T>
                {!item.readAt ? <View style={styles.dot} /> : null}
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );

  return (
    <View style={styles.root}>
      <View style={[styles.header, {paddingTop: edges.top}]}>
        <View style={styles.headerSide}>
          <RoundButton
            icon="chevron-left"
            onPress={() => navigation.goBack()}
            label={s.back}
          />
        </View>
        <View style={styles.headerTitle}>
          <T v="label" align="center" numberOfLines={1}>
            {picker ? tr('notifications') : s.title}
          </T>
        </View>
        <View style={styles.headerSideRight}>
          {app.unreadCount > 0 ? (
            <RoundButton
              icon="check-check"
              onPress={markAll}
              label={picker ? tr('markAllRead') : s.markRead}
            />
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>
      </View>
      {live.failed && rows.length === 0 ? (
        <OfflineState
          synced={
            live.syncedAt ? `${s.synced} ${live.clock}` : s.neverSynced
          }
          onRetry={live.onReload}
        />
      ) : rows.length === 0 && live.busy ? (
        <ScrollView
          {...scrollDefaults}
          contentContainerStyle={[
            styles.loading,
            {paddingHorizontal: gutter},
          ]}>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} h={72} />
          ))}
        </ScrollView>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="bell"
          title={picker ? tr('nothingYet') : s.empty}
        />
      ) : (
        <ScrollView
          {...scrollDefaults}
          refreshControl={
            <RefreshControl
              {...refreshControlProps(color)}
              refreshing={live.busy}
              onRefresh={live.onReload}
            />
          }
          contentContainerStyle={[
            styles.list,
            {paddingHorizontal: gutter},
          ]}>
          {fresh.length > 0 ? (
            <View style={styles.kicker}>
              <T v="section" numberOfLines={1}>
                {s.new}
              </T>
              <T v="caption" color="secondary" numberOfLines={1}>
                {String(fresh.length)}
              </T>
            </View>
          ) : null}
          {fresh.length > 0 ? card(fresh) : null}
          {earlier.length > 0 ? (
            <View style={[styles.kicker, fresh.length > 0 && styles.kickerGap]}>
              <T v="section" numberOfLines={1}>
                {s.earlier}
              </T>
            </View>
          ) : null}
          {earlier.length > 0 ? card(earlier) : null}
        </ScrollView>
      )}
    </View>
  );
};

const toneColor = (
  color: Colors,
  tone: 'red' | 'green' | 'amber' | 'blue' | 'grey',
): string =>
  tone === 'red'
    ? color.statusText.red
    : tone === 'green'
      ? color.statusText.green
      : tone === 'amber'
        ? color.statusIcon.amber
        : tone === 'blue'
          ? color.statusText.blue
          : color.ink;

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  // Centred caps header, no hairline: 48 sides, 20 outer, 12 below.
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: space.x5,
    paddingBottom: space.x3,
  },
  headerSide: {
    width: 48,
    flexDirection: 'row' as const,
    justifyContent: 'flex-start' as const,
  },
  headerTitle: {flex: 1, minWidth: 0, alignItems: 'center' as const},
  headerSideRight: {
    width: 48,
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
  },
  headerSpacer: {width: 48, height: 48},
  list: {paddingBottom: space.x6},
  // Group kicker: 15/20 title left, 13/18 count right.
  kicker: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingBottom: space.x2,
  },
  kickerGap: {paddingTop: space.x6},
  // Group card: 20 radius, 1 px border, 4 vertical / 16 sides.
  card: {
    backgroundColor: color.paper,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: color.divider,
    paddingVertical: space.x1,
    paddingHorizontal: space.x4,
    overflow: 'hidden' as const,
  },
  hairline: {
    height: 1,
    backgroundColor: color.divider,
  },
  // Row: 12 vertical, 12 icon-to-text, time + dot 8 apart at the right.
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x3,
    paddingVertical: space.x3,
  },
  disc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    flexShrink: 0,
  },
  rowText: {flex: 1, minWidth: 0},
  rowMeta: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space.x2,
    flexShrink: 0,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: color.badgeAlert,
  },
  loading: {gap: space.x3, paddingTop: space.x2, paddingBottom: space.x6},
});
