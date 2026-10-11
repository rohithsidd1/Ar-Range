import React from 'react';
import {FlatList, RefreshControl, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {RootStackParamList} from '../../navigation/types';
import {
  navigateToPushTarget,
  routeForPush,
  type PushData,
} from '../../push/routing';
import {clockLabel, useAppData} from '../../store/AppStore';
import {useStrings} from '../../i18n/useStrings';
import {currentLang} from '../../i18n/langStore';
import {renderNotification} from '../../i18n/notifications';
import {useLiveReload} from '../../store/useCloudRefresh';
import type {AppNotification} from '../../store/types';
import {useTheme, useThemedStyles, type Colors} from '../../theme';
import {space} from '../../theme/tokens';
import {Icon, type IconName} from '../../ui/Icon';
import {Card, EmptyState, RoundButton} from '../../ui/primitives';
import {T} from '../../ui/T';
import {scrollDefaults, refreshControlProps} from '../../platform';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const ICON: Record<AppNotification['kind'], {icon: IconName; disc: 'blue' | 'green' | 'amber'}> = {
  sheet_assigned: {icon: 'clipboard-list', disc: 'blue'},
  sheet_reassigned: {icon: 'clipboard-list', disc: 'blue'},
  sheet_cancelled: {icon: 'rotate-ccw', disc: 'amber'},
  sheet_completed: {icon: 'check', disc: 'green'},
  sheet_picked: {icon: 'check', disc: 'green'},
  line_escalated: {icon: 'flag', disc: 'amber'},
  issue_resolved: {icon: 'check', disc: 'green'},
  catalog_request: {icon: 'inbox', disc: 'blue'},
  catalog_approved: {icon: 'archive', disc: 'green'},
  catalog_rejected: {icon: 'x', disc: 'amber'},
  line_backlogged: {icon: 'package', disc: 'amber'},
  backlog_received: {icon: 'shopping-cart', disc: 'amber'},
  backlog_reissued: {icon: 'check', disc: 'green'},
};

/** Picker messages (frame 34): icon disc, title, time with unread dot. */
export const PickerMessagesScreen = ({navigation}: Props) => {
  const app = useAppData();
  const tr = useStrings();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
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
      rackRequestId: (n.params?.rackRequestId as string | undefined) ?? undefined,
    } satisfies PushData);
    if (!target) return;
    navigateToPushTarget(navigation, target);
  };

  const markAll = () =>
    void app.markNotificationsRead({}).then(err => {
      if (err) app.say(err);
    });

  return (
    <View style={[styles.root, {paddingTop: insets.top}]}>
      <View style={styles.header}>
        <RoundButton icon="chevron-left" onPress={() => navigation.goBack()} label={tr('back')} />
        <View style={styles.headerMid}>
          <T v="label" scale="picker" align="center" numberOfLines={2}>
            {tr('messagesTitle')}
          </T>
        </View>
        {app.unreadCount > 0 ? (
          <RoundButton icon="check-check" onPress={markAll} label={tr('markAllRead')} />
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>
      <FlatList
        data={rows}
        keyExtractor={n => String(n.id)}
        initialNumToRender={12}
        windowSize={7}
        {...scrollDefaults}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({item}) => {
          const unread = !item.readAt;
          const glyph = ICON[item.kind] ?? {icon: 'info' as IconName, disc: 'blue' as const};
          const discBg =
            glyph.disc === 'green'
              ? color.tint.green
              : glyph.disc === 'amber'
                ? color.tint.amber
                : color.tint.blue;
          const glyphFg =
            glyph.disc === 'green'
              ? color.statusText.green
              : glyph.disc === 'amber'
                ? color.statusText.amber
                : color.statusText.blue;
          const ms = Date.parse(item.createdAt);
          const time = Number.isFinite(ms) ? clockLabel(ms) : clockLabel();
          const copy = renderNotification(item.kind, item.params, currentLang());
          return (
            <Card scale="picker" gapless onPress={() => open(item)}>
              <View style={styles.rowInner}>
                <View style={[styles.disc, {backgroundColor: discBg}]}>
                  <Icon name={glyph.icon} size={20} color={glyphFg} />
                </View>
                <View style={styles.rowText}>
                  <T v="h3" scale="picker" numberOfLines={2}>
                    {copy.title}
                  </T>
                  {copy.body ? (
                    <T v="caption" scale="picker" color="secondary" numberOfLines={2}>
                      {copy.body}
                    </T>
                  ) : null}
                </View>
                <T v="caption" scale="picker" color="secondary" numeric numberOfLines={1}>
                  {time}
                </T>
                {unread ? <View style={styles.dot} /> : null}
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          <EmptyState icon="bell" title={tr('nothingYet')} />
        }
        refreshControl={
          <RefreshControl
            {...refreshControlProps(color)}
            refreshing={live.busy}
            onRefresh={live.onReload}
          />
        }
      />
    </View>
  );
};

const makeStyles = (color: Colors) => ({
  root: {flex: 1, backgroundColor: color.ground},
  header: {
    minHeight: 60,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: space.x5,
    gap: space.x3,
  },
  headerMid: {flex: 1, minWidth: 0, alignItems: 'center' as const},
  headerSpacer: {width: 48},
  listContent: {paddingHorizontal: space.x5, paddingBottom: space.x6, gap: space.x3, paddingTop: space.x2},
  rowInner: {flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.x3},
  disc: {width: 48, height: 48, borderRadius: 24, alignItems: 'center' as const, justifyContent: 'center' as const},
  rowText: {flex: 1, minWidth: 0, gap: 2},
  dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: color.statusText.red},
});
