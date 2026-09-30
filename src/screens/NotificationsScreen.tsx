import React from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {routeForPush, type PushData} from '../push/routing';
import {clockLabel, todayLabel, useApp} from '../store/AppStore';
import {stamp} from '../store/persist';
import type {AppNotification} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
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
  const app = useApp();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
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

  return (
    <Screen title="Notifications" live onBack={() => navigation.goBack()}>
      {app.unreadCount > 0 ? (
        <Pressable
          onPress={() =>
            void app.markNotificationsRead({}).then(err => {
              if (err) app.say(err);
            })
          }
          style={styles.markAll}>
          <Text style={styles.markAllTxt}>
            MARK ALL READ · {app.unreadCount}
          </Text>
        </Pressable>
      ) : null}
      {rows.map(n => {
        const unread = !n.readAt;
        return (
          <Pressable
            key={n.id}
            onPress={() => open(n)}
            style={({pressed}) => [
              styles.row,
              pressed && {backgroundColor: color.n200},
            ]}>
            <Text style={styles.glyph}>{GLYPH[n.kind] ?? '·'}</Text>
            <View style={styles.main}>
              <View style={styles.titleRow}>
                {unread ? <View style={styles.dot} /> : null}
                <Text
                  style={[styles.title, !unread && styles.titleRead]}
                  numberOfLines={2}>
                  {n.title}
                </Text>
              </View>
              {n.body ? (
                <Text style={styles.body} numberOfLines={3}>
                  {n.body}
                </Text>
              ) : null}
              <Text style={styles.time}>
                {stampOf(n.createdAt) || clockLabel()}
              </Text>
            </View>
          </Pressable>
        );
      })}
      {rows.length === 0 ? <EmptyWarn text="Nothing yet." /> : null}
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  markAll: {
    minHeight: 48,
    justifyContent: 'center' as const,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  markAllTxt: {
    fontFamily: font.extraBold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: color.ink,
  },
  row: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    flexDirection: 'row' as const,
    gap: 12,
  },
  glyph: {
    fontFamily: font.extraBold,
    fontSize: 16,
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
    fontFamily: font.extraBold,
    fontSize: 15,
    letterSpacing: -0.15,
    color: color.ink,
  },
  titleRead: {fontFamily: font.semibold},
  body: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
  },
  time: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n600,
    marginTop: 3,
    fontVariant: ['tabular-nums' as const],
  },
});
