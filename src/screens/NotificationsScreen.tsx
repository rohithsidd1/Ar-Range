import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {routeForPush, type PushData} from '../push/routing';
import {clockLabel, todayLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import type {AppNotification} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {
  AppHeader,
  Card,
  EmptyState,
  TextButton,
  Toolbar,
} from '../ui/primitives';
import {useLayout} from '../ui/responsive';
import {T} from '../ui/T';
import {scrollDefaults} from '../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const ICON: Record<AppNotification['kind'], IconName> = {
  sheet_assigned: 'clipboard-list',
  sheet_reassigned: 'clipboard-list',
  sheet_cancelled: 'x',
  sheet_completed: 'check',
  sheet_picked: 'check',
  line_escalated: 'alert-triangle',
  issue_resolved: 'inbox',
  catalog_request: 'inbox',
  catalog_approved: 'archive',
  catalog_rejected: 'x',
};

const stampOf = (iso: string): string => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const s = stamp(d);
  return s.day === todayLabel() ? s.time : `${s.day} ${s.time}`;
};

/**
 * Staff shell — Notifications. A list screen: no BottomBar; the one
 * action (MARK ALL READ) sits in the Toolbar.
 */
export const NotificationsScreen = ({navigation}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const picker = app.isPickerOnly();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {gutter} = useLayout();
  const live = useLiveReload(true, 'sheets');
  const rows = [...app.notifications].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );

  const open = (n: AppNotification) => {
    void app.markNotificationsRead({ids: [n.id]}).then(err => {
      if (err) app.say(err);
    });
    const target = routeForPush(app, {
      kind: n.kind,
      sheetId: n.sheetId ?? undefined,
      lineId: n.lineId ?? undefined,
      issueId: n.issueId ?? undefined,
      requestId: n.requestId ?? undefined,
    } satisfies PushData);
    if (!target) return;
    switch (target.screen) {
      case 'PickerHome':
        navigation.navigate('PickerHome');
        break;
      case 'PickerLine':
        navigation.navigate('PickerLine', target.params);
        break;
      case 'SheetDetail':
        navigation.navigate('SheetDetail', target.params);
        break;
      case 'Inbox':
        navigation.navigate('Inbox', target.params);
        break;
      case 'Sku':
        navigation.navigate('Sku', target.params);
        break;
      case 'Catalog':
        navigation.navigate('Catalog');
        break;
    }
  };

  const toolbar =
    app.unreadCount > 0 ? (
      <Toolbar>
        <TextButton
          label={
            picker
              ? tr('markAllRead')
              : `MARK ALL READ · ${app.unreadCount}`
          }
          onPress={() =>
            void app.markNotificationsRead({}).then(err => {
              if (err) app.say(err);
            })
          }
        />
      </Toolbar>
    ) : null;

  return (
    <View style={styles.root}>
      <AppHeader
        title={picker ? tr('notifications') : 'Notifications'}
        sub={
          app.unreadCount > 0
            ? `${app.unreadCount} unread`
            : rows.length > 0
              ? 'All read'
              : undefined
        }
        onBack={() => navigation.goBack()}
      />
      {toolbar}
      <FlatList
        data={rows}
        keyExtractor={n => String(n.id)}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.listContent,
          {paddingHorizontal: gutter, paddingBottom: space.x6},
        ]}
        renderItem={({item}) => {
          const unread = !item.readAt;
          return (
            <Card
              emphasis={unread ? 'in' : 'none'}
              onPress={() => open(item)}>
              <View style={styles.rowInner}>
                {unread ? <View style={styles.dot} /> : null}
                <Icon name={ICON[item.kind] ?? 'info'} size={24} color={color.ink} />
                <View style={styles.rowText}>
                  <T v={unread ? 'h3' : 'bodyStrong'} numberOfLines={2}>
                    {item.title}
                  </T>
                  {item.body ? (
                    <T v="caption" color="secondary" numberOfLines={3}>
                      {item.body}
                    </T>
                  ) : null}
                  <T v="caption" color="secondary">
                    {stampOf(item.createdAt) || clockLabel()}
                  </T>
                </View>
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="bell"
            title={picker ? tr('nothingYet') : 'Nothing yet'}
            body="Sheet and catalog events land here."
          />
        }
        refreshControl={
          <RefreshControl
            refreshing={live.busy}
            onRefresh={live.onReload}
            tintColor={color.accent}
            colors={[color.accent]}
            progressBackgroundColor={color.ground}
            title="Release for live stock"
            titleColor={color.n700}
          />
        }
      />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  listContent: {paddingTop: space.x2},
  rowInner: {flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: space.x3},
  rowText: {flex: 1, minWidth: 0},
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: color.accent,
    marginTop: space.x2,
  },
});