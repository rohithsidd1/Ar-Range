import React, {useEffect, useRef} from 'react';
import {Pressable, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import type {RootStackParamList} from '../navigation/types';
import {useAppData} from '../store/AppStore';
import {isStaleDraft} from '../store/selectors';
import {ROLE_LABEL} from '../store/types';
import {font, useTheme, useThemedStyles, type Colors} from '../theme';
import {DashedNote, Hairline, PrimaryButton, Screen} from '../ui/primitives';
import {vibrateLight} from '../utils/haptics';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export const HomeScreen = ({navigation}: Props) => {
  const app = useAppData();
  const {color, scheme, toggleTheme} = useTheme();
  const styles = useThemedStyles(makeStyles);
  const me = app.me;
  const renderCount = useRef(0);
  useEffect(() => {
    if (__DEV__) {
      renderCount.current += 1;
      console.log(`[HomeScreen] render #${renderCount.current}`);
    }
  });
  const refreshTodayCount = app.refreshTodayCount;
  const syncedAt = app.cloudSyncedAt;
  useEffect(() => {
    void refreshTodayCount();
  }, [refreshTodayCount, syncedAt]);
  if (!me) return null;

  const unitsOnHand = app.racks.reduce((n, r) => n + app.rackUnits(r.code), 0);
  const noRacks = app.racks.length === 0;
  const todayMoves = app.todayCount;
  const dark = scheme === 'dark';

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
  const trolleys = app.sheets.filter(
    s => s.type === 'out' && s.status === 'picked',
  );
  const unassigned = app.sheets.filter(s => s.status === 'open');
  const activeCount = app.activeSheets().length;

  const goIn = () => {
    if (!app.can('create_sheet')) return;
    navigation.navigate('StockIn', {});
  };
  const goOut = () => {
    if (!app.can('create_sheet')) return;
    navigation.navigate('StockOut', {});
  };

  const attention: Array<{text: string; go: () => void}> = [];
  if (app.can('resolve_issue') && openIssues.length > 0) {
    attention.push({
      text: `${openIssues.length} problem${openIssues.length === 1 ? '' : 's'} need${openIssues.length === 1 ? 's' : ''} you`,
      go: () => navigation.navigate('Inbox', {tab: 'problems'}),
    });
  }
  if (app.can('approve_catalog') && pendingRequests.length > 0) {
    attention.push({
      text: `${pendingRequests.length} item request${pendingRequests.length === 1 ? '' : 's'}`,
      go: () => navigation.navigate('Inbox', {tab: 'requests'}),
    });
  }
  if (app.can('confirm_receipt') && trolleys.length > 0) {
    attention.push({
      text: `${trolleys.length} ${trolleys.length === 1 ? 'trolley' : 'trolleys'} at the desk`,
      go: () => navigation.navigate('Inbox', {tab: 'desk'}),
    });
  }
  if (app.can('assign_sheet') && unassigned.length > 0) {
    attention.push({
      text: `${unassigned.length} ${unassigned.length === 1 ? 'sheet' : 'sheets'} not assigned`,
      go: () => navigation.navigate('Sheets'),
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
        text: `${staleHolding} stale sheet${staleHolding === 1 ? '' : 's'} holding stock`,
        go: () => navigation.navigate('Sheets'),
      });
    }
  }

  const secondary: Array<{label: string; sub: string; go: () => void}> = [
    {
      label: 'SHEETS',
      sub: `${activeCount} active`,
      go: () => navigation.navigate('Sheets'),
    },
  ];
  if (app.can('find_stock')) {
    secondary.push({
      label: 'FIND STOCK',
      sub: 'Where is this barcode?',
      go: () => navigation.navigate('Find', {}),
    });
  }
  secondary.push({
    label: 'CATALOG',
    sub: `${app.skus.length} SKUs`,
    go: () => navigation.navigate('Catalog'),
  });
  if (app.can('create_rack') || app.can('edit_rack') || app.can('archive_rack')) {
    secondary.push({
      label: 'RACKS',
      sub: `${app.racks.length} racks`,
      go: () => navigation.navigate('Racks'),
    });
  }
  if (app.can('view_history')) {
    secondary.push({
      label: 'HISTORY',
      sub: 'Full ledger',
      go: () => navigation.navigate('History'),
    });
  }
  if (app.can('resolve_issue') || app.can('approve_catalog')) {
    secondary.push({
      label: 'INBOX',
      sub: `${openIssues.length + pendingRequests.length} waiting`,
      go: () => navigation.navigate('Inbox'),
    });
  }
  if (app.can('manage_users')) {
    secondary.push({
      label: 'USERS',
      sub: `${app.users.length} people`,
      go: () => navigation.navigate('Users'),
    });
  }
  secondary.push({
    label: 'SETTINGS',
    sub: ROLE_LABEL[me.template],
    go: () => navigation.navigate('Settings'),
  });


  return (
    <Screen
      title="Home"
      live
      mark
      mode="full"
      bell={{
        count: app.unreadCount,
        onPress: () => navigation.navigate('Notifications'),
      }}>
      <View style={styles.pulse}>
        <View style={styles.plate}>
          <Text style={styles.godown} numberOfLines={1}>
            {app.godownName || 'Godown'}
          </Text>
          <View style={styles.whoCol}>
            <Text style={styles.whoName} numberOfLines={1}>
              {me.name}
            </Text>
            <Text style={styles.whoRole}>{ROLE_LABEL[me.template]}</Text>
          </View>
        </View>
        <View style={styles.stats}>
          <View style={[styles.stat, styles.statRule]}>
            <Text style={styles.num}>{app.racks.length}</Text>
            <Text style={styles.statLabel}>Racks</Text>
          </View>
          <View style={[styles.stat, styles.statRule]}>
            <Text style={styles.num}>{unitsOnHand}</Text>
            <Text style={styles.statLabel}>Units on hand</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.num, {color: color.accent700}]}>
              {todayMoves}
            </Text>
            <Text style={styles.statLabel}>Today</Text>
          </View>
        </View>
      </View>

      {app.incomingUnits > 0 || app.reservedUnits > 0 ? (
        <View style={styles.flow}>
          {app.incomingUnits > 0 ? (
            <>
              <Pressable
                onPress={() => navigation.navigate('Sheets', {filter: 'in'})}
                style={({pressed}) => [
                  styles.flowRow,
                  pressed && {backgroundColor: color.n200},
                ]}>
                <Text style={styles.flowNum}>{app.incomingUnits}</Text>
                <View style={styles.flowText}>
                  <Text style={styles.flowKicker}>Incoming · not shelved</Text>
                  <Text style={styles.flowSub}>
                    {inSheets.length} IN {inSheets.length === 1 ? 'sheet' : 'sheets'}
                  </Text>
                </View>
              </Pressable>
              {app.reservedUnits > 0 ? <Hairline /> : null}
            </>
          ) : null}
          {app.reservedUnits > 0 ? (
            <Pressable
              onPress={() => navigation.navigate('Sheets', {filter: 'out'})}
              style={({pressed}) => [
                styles.flowRow,
                pressed && {backgroundColor: color.n200},
              ]}>
              <Text style={styles.flowNum}>{app.reservedUnits}</Text>
              <View style={styles.flowText}>
                <Text style={styles.flowKicker}>Reserved for dispatch</Text>
                <Text style={styles.flowSub}>
                  {outSheets.length} OUT {outSheets.length === 1 ? 'sheet' : 'sheets'}
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {attention.map(a => (
        <Pressable
          key={a.text}
          onPress={a.go}
          style={({pressed}) => [
            styles.attn,
            pressed && {opacity: 0.72},
          ]}>
          <Text style={styles.attnText}>{a.text}</Text>
        </Pressable>
      ))}

      {noRacks ? (
        <>
          <DashedNote
            text={
              app.can('create_rack')
                ? 'Create racks before you can receive a truck.'
                : 'Ask your manager to create racks.'
            }
          />
          {app.can('create_rack') ? (
            <View style={{paddingHorizontal: 18, paddingBottom: 8}}>
              <PrimaryButton
                label="CREATE RACK"
                ink
                size="md"
                onPress={() => navigation.navigate('CreateRack')}
              />
            </View>
          ) : null}
        </>
      ) : null}

      <View style={styles.actions}>
        {app.can('create_sheet') ? (
          <Pressable
            onPress={goIn}
            style={({pressed}) => [
              styles.inBtn,
              pressed && {backgroundColor: color.accent600},
            ]}>
            <Text style={styles.inLabel}>STOCK IN</Text>
            <Text style={styles.inMeta}>Receive truck</Text>
          </Pressable>
        ) : null}
        {app.can('create_sheet') ? (
          <Pressable
            onPress={goOut}
            style={({pressed}) => [
              styles.outBtn,
              pressed && {backgroundColor: color.n200},
            ]}>
            <Text style={styles.outLabel}>STOCK OUT</Text>
            <Text style={styles.outMeta}>Dispatch</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.grid}>
        {secondary.map(s => (
          <Pressable
            key={s.label}
            onPress={s.go}
            style={({pressed}) => [
              styles.cell,
              pressed && {backgroundColor: color.n200},
            ]}>
            <Text style={styles.cellLabel}>{s.label}</Text>
            <Text style={styles.cellSub}>{s.sub}</Text>
          </Pressable>
        ))}
        <Pressable
          onPress={() => {
            const next = dark ? 'light' : 'dark';
            toggleTheme();
            vibrateLight();
            app.say(next === 'dark' ? 'Dark mode on.' : 'Light mode on.');
          }}
          style={({pressed}) => [
            styles.cell,
            styles.themeCell,
            pressed && {backgroundColor: color.n200},
          ]}>
          <Text style={styles.cellLabel}>{dark ? 'LIGHT' : 'DARK'}</Text>
          <Text style={styles.cellSub}>
            {dark ? 'Dark now · tap for light' : 'Light now · tap for dark'}
          </Text>
        </Pressable>
        {(secondary.length + 1) % 2 === 1 ? (
          <View style={[styles.cell, styles.emptyCell]} accessibilityElementsHidden />
        ) : null}
      </View>
    </Screen>
  );
};

const makeStyles = (color: Colors) => ({
  pulse: {
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  plate: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
    gap: 16,
  },
  godown: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: color.ink,
  },
  whoCol: {
    maxWidth: '42%' as const,
    alignItems: 'flex-end' as const,
  },
  whoName: {
    fontFamily: font.extraBold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: -0.1,
    color: color.ink,
    textAlign: 'right' as const,
  },
  whoRole: {
    fontFamily: font.regular,
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 2,
  },
  stats: {
    flexDirection: 'row' as const,
  },
  stat: {flex: 1, paddingVertical: 14, paddingHorizontal: 16},
  statRule: {borderRightWidth: 1, borderRightColor: color.divider},
  num: {
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 26,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
  },
  statLabel: {
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    marginTop: 2,
  },
  flow: {
    borderBottomWidth: 2,
    borderBottomColor: color.divider,
  },
  flowRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: 14,
    paddingHorizontal: 18,
    gap: 14,
  },
  flowNum: {
    fontFamily: font.extraBold,
    fontSize: 26,
    lineHeight: 26,
    color: color.ink,
    fontVariant: ['tabular-nums' as const],
    minWidth: 56,
  },
  flowText: {flex: 1, alignItems: 'flex-end' as const},
  flowKicker: {
    fontFamily: font.regular,
    fontSize: 11,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
    color: color.n700,
    textAlign: 'right' as const,
  },
  flowSub: {
    fontFamily: font.regular,
    fontSize: 12,
    color: color.n700,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  attn: {
    marginHorizontal: 18,
    marginTop: 12,
    borderLeftWidth: 4,
    borderLeftColor: color.accent,
    backgroundColor: color.accent100,
    padding: 14,
  },
  attnText: {fontFamily: font.regular, fontSize: 13, color: color.accent800},
  actions: {paddingHorizontal: 18, paddingTop: 18, gap: 12},
  inBtn: {
    backgroundColor: color.accent,
    paddingVertical: 22,
    paddingHorizontal: 18,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  inLabel: {
    fontFamily: font.extraBold,
    fontSize: 30,
    letterSpacing: -0.75,
    lineHeight: 30,
    color: color.white,
  },
  inMeta: {
    marginLeft: 'auto' as const,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: color.white,
    opacity: 0.9,
  },
  outBtn: {
    borderWidth: 2,
    borderColor: color.ink,
    paddingVertical: 22,
    paddingHorizontal: 18,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  outLabel: {
    fontFamily: font.extraBold,
    fontSize: 30,
    letterSpacing: -0.75,
    lineHeight: 30,
    color: color.ink,
  },
  outMeta: {
    marginLeft: 'auto' as const,
    fontFamily: font.regular,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: color.n700,
  },
  grid: {
    margin: 18,
    borderWidth: 1,
    borderColor: color.divider,
    backgroundColor: color.divider,
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
  },
  cell: {
    width: '50%' as const,
    backgroundColor: color.ground,
    paddingVertical: 16,
    paddingHorizontal: 14,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.divider,
  },
  themeCell: {
    backgroundColor: color.paper,
  },
  emptyCell: {
    backgroundColor: color.ground,
  },
  cellLabel: {
    fontFamily: font.extraBold,
    fontSize: 15,
    letterSpacing: -0.15,
    color: color.ink,
  },
  cellSub: {
    fontFamily: font.regular,
    fontSize: 11,
    color: color.n700,
    marginTop: 2,
  },
});
