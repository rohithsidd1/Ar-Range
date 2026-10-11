import React from 'react';
import {Pressable, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {
  navigateToPushTarget,
  routeForPush,
  type PushData,
} from '../push/routing';
import {clockLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {currentLang} from '../i18n/langStore';
import {renderNotification} from '../i18n/notifications';
import {useLiveReload} from '../store/useCloudRefresh';
import type {AppNotification} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {layout, radius, slots, space} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {
  AppHeader,
  EmptyState,
  OfflineState,
  Screen,
  Skeleton,
} from '../ui/primitives';
import {T} from '../ui/T';
import {pressedStyle, rippleFor} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;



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
  line_backlogged: {icon: 'package', tone: 'amber'},
  backlog_received: {icon: 'shopping-cart', tone: 'amber'},
  backlog_reissued: {icon: 'badge-check', tone: 'green'},
};

const stampOf = (iso: string): string => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const time = new Intl.DateTimeFormat(undefined, {hour: 'numeric', minute: '2-digit', numberingSystem: 'latn'}).format(d);
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${new Intl.DateTimeFormat(undefined, {day: 'numeric', month: 'short', numberingSystem: 'latn'}).format(d)} ${time}`;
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
  const app = useAppData();
  const tr = useStrings();
  const picker = app.isPickerOnly();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const live = useLiveReload(true, 'sheets');
  /**
   * Round 12: the shell draws the `RefreshControl`, so the reload state is
   * handed to it rather than wrapped in a `ScrollView` here.
   */
  const liveState = {
    onReload: live.onReload,
    busy: live.busy,
    failed: live.failed,
    clock: live.clock,
    syncBit: '',
  };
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
      rackRequestId: (n.params?.rackRequestId as string | undefined) ?? undefined,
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
        const copy = renderNotification(item.kind, item.params, currentLang());
        return (
          <View key={String(item.id)}>
            {i > 0 ? <View style={styles.hairline} /> : null}
            <Pressable
              onPress={() => open(item)}
              accessibilityRole="button"
              accessibilityLabel={copy.title}
              android_ripple={rippleFor('row', color.divider)}
              style={state => [styles.row, pressedStyle('row')(state)]}>
              <View style={[styles.disc, {backgroundColor: color.tint[meta.tone]}]}>
                <Icon name={meta.icon} size={20} color={glyph} />
              </View>
              <View style={styles.rowText}>
                 <T v="h3" numberOfLines={2}>
                  {copy.title}
                </T>
                {copy.body ? (
                   <T v="caption" color="secondary" numberOfLines={2}>
                    {copy.body}
                  </T>
                ) : null}
              </View>
              <View style={styles.rowMeta}>
                 <T v="caption" color="secondary" numberOfLines={2}>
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

  // Round 12: the shell is `Screen`, so the 16 under the header hairline and
  // the gutter are the primitive's. The four states below are branches of the
  // *body*, not of the screen: they choose what the shell scrolls, and the
  // header mounts in all of them.
  const headerNode = (
    <AppHeader
      variant="child"
      title={picker ? tr('notifications') : tr('inboxCenterTitle')}
      onBack={() => navigation.goBack()}
      closeIcon="chevron-left"
      actions={
        app.unreadCount > 0
          ? [
              {
                icon: 'check-check',
                label: tr('markAllRead'),
                onPress: markAll,
              },
            ]
          : undefined
      }
    />
  );

  return (
    <Screen
      live
      liveState={liveState}
      bodyBottom={space.x6}
      header={headerNode}>
      {live.failed && rows.length === 0 ? (
        <OfflineState
          synced={live.syncedAt ? `${tr('synced')} ${live.clock}` : tr('notSynced')}
          onRetry={live.onReload}
        />
      ) : rows.length === 0 && live.busy ? (
        <View style={styles.loading}>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} h={60} radius={16} />
          ))}
        </View>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="bell"
          title={picker ? tr('nothingYet') : tr('allCaughtUp')}
        />
      ) : (
        <View style={styles.list}>
          {fresh.length > 0 ? (
            <View style={[styles.kicker, styles.kickerFirst]}>
               <T v="section" numberOfLines={2}>
                {tr('newWord')}
              </T>
               <T v="caption" color="secondary" numberOfLines={2}>
                {String(fresh.length)}
              </T>
            </View>
          ) : null}
          {fresh.length > 0 ? card(fresh) : null}
          {earlier.length > 0 ? (
            <View style={[styles.kicker, fresh.length > 0 && styles.kickerGap]}>
               <T v="section" numberOfLines={2}>
                {tr('earlierWord')}
              </T>
               <T v="caption" color="secondary" numberOfLines={2}>
                {String(earlier.length)}
              </T>
            </View>
          ) : null}
          {earlier.length > 0 ? card(earlier) : null}
        </View>
      )}
    </Screen>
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
  list: {paddingBottom: space.x6},
  // Group kicker: 15/20 title left, 13/18 count right — 14 above the first
  // group, 10 below every kicker, 24 between the groups (`5 — List`).
  kicker: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingBottom: layout.cardGap,
  },
  kickerFirst: {paddingTop: slots.sectionRowTop},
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
  /** The six loading blocks, 10 apart. The body's bottom pad is the shell's. */
  loading: {gap: layout.cardGap},
});
