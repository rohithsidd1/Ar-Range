import React from 'react';
import {FlatList, Platform, Pressable, RefreshControl, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {routeForPush, type PushData} from '../push/routing';
import {clockLabel, todayLabel, useAppData} from '../store/AppStore';
import {useStrings} from '../i18n/useStrings';
import {useLiveReload} from '../store/useCloudRefresh';
import {stamp} from '../store/persist';
import type {AppNotification} from '../store/types';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {EmptyWarn, Screen} from '../ui/primitives';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const GLYPH: Record<AppNotification['kind'], string> = {
  sheet_assigned: '▶',
  sheet_reassigned: '▶',
  sheet_cancelled: '⊘',
  sheet_completed: '✓',
  sheet_picked: '✓',
  line_escalated: '!',
  issue_resolved: '↩',
  catalog_request: '?',
  catalog_approved: '✓',
  catalog_rejected: '✕',
};

const stampOf = (iso: string): string => {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const s = stamp(d);
  return s.day === todayLabel() ? s.time : `${s.day} ${s.time}`;
};

export const NotificationsScreen = ({navigation}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const picker = app.isPickerOnly();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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

  const renderRow = ({item}: {item: AppNotification}) => {
    const unread = !item.readAt;
    return (
      <Pressable
        onPress={() => open(item)}
        style={({pressed}) => [
          styles.rowPress,
          pressed && {backgroundColor: color.n200},
        ]}>
        <Text style={styles.glyph}>{GLYPH[item.kind] ?? '·'}</Text>
        <View style={styles.main}>
          <View style={styles.titleRow}>
            {unread ? <View style={styles.dot} /> : null}
            <Text
              style={[styles.title, !unread && styles.titleRead]}
              numberOfLines={2}>
              {item.title}
            </Text>
          </View>
          {item.body ? (
            <Text style={styles.body} numberOfLines={3}>
              {item.body}
            </Text>
          ) : null}
          <Text style={styles.time}>
            {stampOf(item.createdAt) || clockLabel()}
          </Text>
        </View>
      </Pressable>
    );
  };

  const toolbar = app.unreadCount > 0 ? (
    <View style={styles.toolbar}>
      <Pressable
        onPress={() =>
          void app.markNotificationsRead({}).then(err => {
            if (err) app.say(err);
          })
        }
        style={styles.toolbarAction}>
        <Text style={styles.toolbarActionText}>
          {picker ? tr('markAllRead') : `MARK ALL READ · ${app.unreadCount}`}
        </Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <Screen
      title={picker ? tr('notifications') : 'Notifications'}
      compact={picker ? false : undefined}
      live
      list
      liveState={live}
      onBack={() => navigation.goBack()}
      toolbar={toolbar}>
      <FlatList
        data={rows}
        renderItem={renderRow}
        keyExtractor={n => String(n.id)}
        initialNumToRender={12}
        windowSize={7}
        removeClippedSubviews={Platform.OS === 'android'}
        ListEmptyComponent={<EmptyWarn text={picker ? tr('nothingYet') : 'Nothing yet.'} />}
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
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  toolbar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'flex-end' as const,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  toolbarAction: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toolbarActionText: {
    fontFamily: 'System',
    fontSize: 12,
    fontWeight: '600' as const,
    color: color.ink,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    gap: 12,
  },
  rowPress: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row',
    gap: 12,
  },
  glyph: {
    fontFamily: 'System',
    fontSize: 16,
    fontWeight: '700' as const,
    color: color.n700,
    width: 20,
    textAlign: 'center' as const,
  },
  main: {flex: 1, minWidth: 0},
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
  },
  dot: {width: 6, height: 6, backgroundColor: color.accent},
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'System',
    fontSize: 15,
    fontWeight: '700' as const,
    letterSpacing: -0.15,
    color: color.ink,
  },
  titleRead: {fontFamily: 'System', fontWeight: '600' as const},
  body: {
    fontFamily: 'System',
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
  },
  time: {
    fontFamily: 'System',
    fontSize: 11,
    color: color.n600,
    marginTop: 3,
    fontVariant: ['tabular-nums' as const],
  },
});