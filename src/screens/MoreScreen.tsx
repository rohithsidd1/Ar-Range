import {useGo} from '../navigation/go';
import React from 'react';
import {View} from 'react-native';
import type {BottomTabScreenProps} from '@react-navigation/bottom-tabs';

import type {TabParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {useTheme, useThemedStyles, type Colors} from '../theme';
import {space} from '../theme/tokens';
import {Icon, type IconName} from '../ui/Icon';
import {AppHeader, Card, Row, Screen} from '../ui/primitives';

type Props = BottomTabScreenProps<TabParamList, 'MoreTab'>;

/**
 * Copy for this screen, in one map. Staff screens stay English until
 * Step 10; nothing outside this map may carry screen copy.
 */
export const moreStrings = {
  title: 'More',
  users: 'Users',
  labels: 'Labels',
  settings: 'Settings',
  notifications: 'Notifications',
  gallery: 'Design gallery',
};

/**
 * MORE — the fifth tab's root.
 *
 * Matched to the `More tab` frame in `design/pages/04-shared.html`
 * (render: `design/renders/step6/more-tab.png`).
 *
 * The frame is a root header and ONE bordered card holding rows: a 20 px icon
 * in a 36 px grey circle, a 16 px title, a 13 px count caption and a chevron,
 * with hairlines between rows. There is **no profile row** in the frame — the
 * first row is Users — so this screen has none either. The plan asked for
 * one; the design does not have it, and the design wins.
 *
 * The theme toggle is deliberately absent: it lives on Home.
 */
export const MoreScreen = ({}: Props) => {
  const s = moreStrings;
  const go = useGo();
  const app = useAppData();
  const {color} = useTheme();
  const styles = useThemedStyles(makeStyles);

  type MoreRow = {
    key: string;
    icon: IconName;
    title: string;
    meta?: string;
    onPress: () => void;
    hidden?: boolean;
  };
  const rows: MoreRow[] = ([
    {
      key: 'users',
      icon: 'users',
      title: s.users,
      meta: String(app.users.length),
      onPress: () => go('Users'),
      hidden: !app.can('manage_users'),
    },
    {
      key: 'labels',
      icon: 'printer',
      title: s.labels,
      meta: String(app.racks.length),
      onPress: () => go('RackLabels'),
      hidden: !app.can('edit_rack'),
    },
    {
      key: 'settings',
      icon: 'settings',
      title: s.settings,
      onPress: () => go('Settings'),
    },
    {
      key: 'notifications',
      icon: 'bell',
      title: s.notifications,
      meta: String(app.unreadCount),
      onPress: () => go('Notifications'),
    },
    {
      key: 'gallery',
      icon: 'image',
      title: s.gallery,
      onPress: () => go('Gallery'),
      hidden: !__DEV__,
    },
  ] as MoreRow[]).filter(r => !r.hidden);

  // Round 12: the shell is `Screen`, so the 16 under the header hairline and
  // the gutter come from the primitive rather than from this file's own
  // `ScrollView`, which is why the first row no longer touches the header.
  return (
    <Screen
      title={s.title}
      bodyBottom={space.x6}
      header={<AppHeader title={s.title} variant="root" />}>
      <Card gapless>
        {rows.map((r, i) => (
          <View key={r.key}>
            {i > 0 ? <View style={styles.hairline} /> : null}
            <Row
              leading={
                <View style={styles.icon}>
                  <Icon name={r.icon} size={20} color={color.ink} />
                </View>
              }
              title={r.title}
              sub={r.meta}
              onPress={r.onPress}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
};
const makeStyles = (color: Colors) => ({
  /** 20 px glyph in a 36 px circle, sunken. */
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.sunken,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  /** Insets to the Row's content start: the card's 8 plus the Row's own 8. */
  hairline: {
    height: 1,
    backgroundColor: color.divider,
    marginHorizontal: space.x2,
  },
});

export default MoreScreen;
